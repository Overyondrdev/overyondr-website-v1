// Staying up through brief hiccups (4 Dec 2026: a passing D1 error failed sign-ins on the Asset Library). Google calls
// have a time limit and are tried again on a network error or a 5xx; a failure shows a friendly page with a way to
// try again (never a blank page); directory reads from KV are retried; housekeeping never fails a request; the
// people picker retries and never caches a failure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { signES256 } from '../src/jwt.js';
import { fetchRetry } from '../src/index.js';
import { KV_DATA, KV_META, storedDirectory } from '../src/directory.js';

const noWait = async () => {};
const quiet = (fn) => async () => {
  const w = console.warn, e = console.error;
  console.warn = console.error = () => {};
  try { await fn(); } finally { console.warn = w; console.error = e; }
};
const now = () => Math.floor(Date.now() / 1000);
async function keys() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { ...(await crypto.subtle.exportKey('jwk', kp.privateKey)), kid: 'k1' };
}
const baseEnv = (priv) => ({ SITE_DOMAIN: 'overyondrdev.com', ALLOWED_EMAIL_DOMAINS: 'overyondr.com', GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec', SESSION_PRIVATE_JWK: JSON.stringify(priv) });

test('fetchRetry: a 5xx or a network error is tried again; a 4xx is an answer', quiet(async () => {
  let n = 0;
  const flaky = async () => (++n < 2 ? new Response('busy', { status: 503 }) : new Response('ok'));
  assert.equal(await (await fetchRetry('https://oauth2.googleapis.com/token', {}, { fetchFn: flaky, wait: noWait })).text(), 'ok');
  assert.equal(n, 2);
  n = 0;
  const down = async () => { n++; throw new TypeError('network'); };
  await assert.rejects(fetchRetry('https://www.googleapis.com/oauth2/v3/certs', {}, { fetchFn: down, wait: noWait }), /network/);
  assert.equal(n, 3);
  n = 0;
  const refused = async () => { n++; return new Response('{"error":"invalid_grant"}', { status: 400 }); };
  assert.equal((await fetchRetry('https://oauth2.googleapis.com/token', {}, { fetchFn: refused, wait: noWait, tries: 2 })).status, 400);
  assert.equal(n, 1);
  n = 0;
  const still = async () => { n++; return new Response('busy', { status: 502 }); };
  assert.equal((await fetchRetry('https://oauth2.googleapis.com/token', {}, { fetchFn: still, wait: noWait, tries: 2 })).status, 502);
  assert.equal(n, 2);
  let signal;
  await fetchRetry('https://www.googleapis.com/oauth2/v3/certs', {}, { fetchFn: async (_u, init) => ((signal = init.signal), new Response('ok')) });
  assert.ok(signal instanceof AbortSignal, 'every Google call has a time limit');
}));

test('callback: Google unreachable gives the friendly "try again" page (not a blank 500), and the flow cookie is cleared', quiet(async () => {
  const worker = (await import('../src/index.js')).default;
  const priv = await keys();
  const flow = await signES256({ typ: 'flow', state: 's1', nonce: 'n1', v: 'verifier', r: 'https://ads.overyondrdev.com/', iat: now(), exp: now() + 600 }, priv);
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new TypeError('network connection lost'); };
  try {
    const r = await worker.fetch(new Request('https://auth.overyondrdev.com/callback?state=s1&code=c1', { headers: { cookie: `yondr_auth_flow=${flow}` } }), baseEnv(priv));
    assert.equal(r.status, 502);
    const body = await r.text();
    assert.match(body, /Let’s try that again/);
    assert.match(body, /didn’t answer in time/);
    assert.match(body, /\/login\/google\?return=https%3A%2F%2Fads\.overyondrdev\.com%2F/, 'Continue starts again and goes back to the site');
    assert.match(r.headers.get('set-cookie'), /yondr_auth_flow=;.*Max-Age=0/);
    assert.equal(calls, 2, 'the code exchange is tried twice, no more');
  } finally {
    globalThis.fetch = real;
  }
}));

test('an unexpected error shows "Something went wrong" with a Try again button', quiet(async () => {
  const worker = (await import('../src/index.js')).default;
  const env = { SITE_DOMAIN: 'overyondrdev.com', SESSION_PRIVATE_JWK: '{not json' };
  const r = await worker.fetch(new Request('https://auth.overyondrdev.com/login?return=https%3A%2F%2Fads.overyondrdev.com%2F'), env);
  assert.equal(r.status, 500);
  const body = await r.text();
  assert.match(body, /Something went wrong/);
  assert.match(body, /href="\/login\?return=https%3A%2F%2Fads\.overyondrdev\.com%2F"[^>]*><span>Try again/);
}));

function flakyKv(failures, data) {
  let left = failures;
  const m = new Map([[KV_DATA, JSON.stringify(data)]]);
  return {
    get: async (k, t) => {
      if (left-- > 0) throw new Error('KV GET failed: 500 Internal Server Error');
      return m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null;
    },
    put: async (k, v) => void m.set(k, v),
  };
}
const people = { updated: 't', people: [{ name: 'Sam Lee', email: 'sam@overyondr.com', title: 'Designer', active: true }] };

test('directory reads: a passing KV failure is retried; three in a row are passed on', quiet(async () => {
  assert.equal((await storedDirectory({ DIRECTORY: flakyKv(2, people) }, { wait: noWait })).people.length, 1);
  await assert.rejects(storedDirectory({ DIRECTORY: flakyKv(3, people) }, { wait: noWait }), /KV GET failed/);
}));

test('/api/people: housekeeping (the freshness check) failing never fails the answer; a failing read is a 503 JSON', quiet(async () => {
  const worker = (await import('../src/index.js')).default;
  const priv = await keys();
  const tok = await signES256({ typ: 'session', iss: 'https://auth.overyondrdev.com', aud: 'overyondrdev.com', email: 'sam@overyondr.com', iat: now(), exp: now() + 3600 }, priv);
  const headers = { cookie: `yondr_session=${tok}`, origin: 'https://ads.overyondrdev.com' };
  // The first KV read (the freshness check's meta) fails; the directory read then succeeds.
  const env = { ...baseEnv(priv), DIRECTORY: flakyKv(1, people) };
  const r = await worker.fetch(new Request('https://auth.overyondrdev.com/api/people', { headers }), env, { waitUntil() {} });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).people[0].email, 'sam@overyondr.com');
  // KV down: a JSON error with CORS, so the picker can tell (and the site keeps working with a plain field).
  const down = { ...baseEnv(priv), DIRECTORY: flakyKv(99, people) };
  const d = await worker.fetch(new Request('https://auth.overyondrdev.com/api/people', { headers }), down, { waitUntil() {} });
  assert.equal(d.status, 503);
  assert.equal(d.headers.get('access-control-allow-origin'), 'https://ads.overyondrdev.com');
  assert.match((await d.json()).error, /try again/i);
}));

test('cron: a failing directory sync is logged, never an unhandled rejection', quiet(async () => {
  const worker = (await import('../src/index.js')).default;
  const waits = [];
  await worker.scheduled({}, { DIRECTORY: { get: async () => { throw new Error('KV down'); }, put: async () => {} } }, { waitUntil: (p) => waits.push(p) });
  assert.equal(waits.length, 1);
  await waits[0]; // resolves (the error is logged), does not reject
}));

async function picker(fetchImpl) {
  const vm = await import('node:vm');
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/people-picker.client.js', import.meta.url), 'utf8');
  const store = {};
  const storage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const document = { readyState: 'complete', adoptedStyleSheets: [], documentElement: {}, querySelectorAll: () => [], head: { appendChild() {} } };
  const window = {};
  vm.runInNewContext(src, { window, document, sessionStorage: storage, localStorage: storage, CSSStyleSheet: class { replaceSync() {} }, MutationObserver: class { observe() {} }, fetch: fetchImpl, setTimeout: (f) => setTimeout(f, 0), Promise, JSON, Date, Event: class {}, CustomEvent: class {} });
  return { P: window.YondrPeople, store };
}

test('picker: a 5xx or a network error is tried again; a failure is not cached, so the next search asks again', async () => {
  let n = 0;
  const flaky = async () => (++n === 1 ? { ok: false, status: 503 } : n === 2 ? Promise.reject(new TypeError('offline')) : { ok: true, status: 200, json: async () => people });
  const { P } = await picker(flaky);
  assert.deepEqual(JSON.parse(JSON.stringify((await P.search('sam')).map((p) => p.email))), ['sam@overyondr.com']);
  assert.equal(n, 3);

  let m = 0;
  const down = async () => { m++; return m <= 3 ? { ok: false, status: 500 } : { ok: true, status: 200, json: async () => people }; };
  const b = await picker(down);
  assert.equal((await b.P.search('sam')).length, 0, 'three failures: nothing to suggest, the field still works');
  assert.equal(m, 3);
  assert.equal(b.store['yondr-people-cache-v2'], undefined, 'the failure is not cached');
  assert.equal((await b.P.search('sam')).length, 1, 'the next search asks again and gets the list');
});
