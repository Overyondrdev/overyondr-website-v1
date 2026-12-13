// The home tour's progress API (src/worker/tour.js via src/worker/index.js): signed in only, by login, CSRF on POST,
// the version only ever goes up, 503 without the database. A stand-in D1 on node:sqlite. Fictional people only.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from '../src/worker/index.js';

const SAM = 'sam.requester@overyondr.com';
const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const PUBLIC_JWK = JSON.stringify({ ...(await crypto.subtle.exportKey('jwk', keys.publicKey)), kid: 'test-key' });
const b64u = (b) => Buffer.from(b).toString('base64url');
async function session(email) {
  const h = b64u(JSON.stringify({ alg: 'ES256', kid: 'test-key', typ: 'JWT' }));
  const p = b64u(JSON.stringify({ typ: 'session', iss: 'https://auth.overyondrdev.com', aud: 'overyondrdev.com', exp: Date.now() / 1000 + 3600, email, name: 'Test' }));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${b64u(sig)}`;
}
function d1() {
  const db = new DatabaseSync(':memory:');
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) || null,
    run: async () => { if (/^\s*CREATE/i.test(sql)) db.exec(sql); else db.prepare(sql).run(...args); return { success: true }; },
  });
  return { prepare: (sql) => stmt(sql), raw: db };
}
const env = (db) => ({ YONDR_AUTH_PUBLIC_JWK: PUBLIC_JWK, ALLOWED_EMAIL_DOMAINS: 'overyondr.com', HOME_DB: db, ASSETS: { fetch: async () => new Response('x') } });
const req = async (email, path, init = {}) => new Request('https://overyondrdev.com' + path, { ...init, headers: { ...(email ? { cookie: `yondr_session=${await session(email)}` } : {}), ...(init.headers || {}) } });
const post = (email, body, headers = { 'X-Yondr-Home': '1', Origin: 'https://overyondrdev.com', 'content-type': 'application/json' }) =>
  req(email, '/api/tour', { method: 'POST', headers, body: JSON.stringify(body) });

test('never seen, then seen; the version only goes up; done sets completed_at', async () => {
  const db = d1(), e = env(db);
  let r = await (await worker.fetch(await req(SAM, '/api/tour?tour=home'), e)).json();
  assert.deepEqual(r, { tour: 'home', seen_version: null, completed_at: null });
  assert.equal((await worker.fetch(await post(SAM, { tour: 'home', seen_version: 2 }), e)).status, 200);
  assert.equal((await worker.fetch(await post(SAM, { tour: 'home', seen_version: 1, done: true }), e)).status, 200);
  r = await (await worker.fetch(await req(SAM.toUpperCase(), '/api/tour?tour=home'), e)).json();
  assert.equal(r.seen_version, 2);
  assert.ok(r.completed_at);
  assert.deepEqual(Object.keys(db.raw.prepare('SELECT * FROM tour_progress').get()).sort(), ['completed_at', 'email', 'seen_version', 'tour_id', 'updated_at']);
});

test('signed out: 401 JSON, never the sign-in redirect', async () => {
  const e = env(d1());
  assert.equal((await worker.fetch(await req(null, '/api/tour?tour=home'), e)).status, 401);
  assert.equal((await worker.fetch(await post(null, { tour: 'home', seen_version: 1 }), e)).status, 401);
});

test('POST needs the CSRF header and our own Origin; bad input is refused', async () => {
  const e = env(d1());
  assert.equal((await worker.fetch(await post(SAM, { tour: 'home', seen_version: 1 }, { Origin: 'https://overyondrdev.com' }), e)).status, 403);
  assert.equal((await worker.fetch(await post(SAM, { tour: 'home', seen_version: 1 }, { 'X-Yondr-Home': '1', Origin: 'https://evil.example' }), e)).status, 403);
  for (const bad of [{ tour: 'Home!', seen_version: 1 }, { tour: 'home', seen_version: -1 }, { tour: 'home', seen_version: 1.5 }, { tour: 'home', seen_version: '2' }])
    assert.equal((await worker.fetch(await post(SAM, bad), e)).status, 400, JSON.stringify(bad));
  assert.equal((await worker.fetch(await req(SAM, '/api/tour?tour=../x'), e)).status, 400);
});

test('without the database: 503 (the page falls back to localStorage)', async () => {
  assert.equal((await worker.fetch(await req(SAM, '/api/tour?tour=home'), env(undefined))).status, 503);
});
