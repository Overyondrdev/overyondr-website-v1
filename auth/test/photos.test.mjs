// Google profile photos in the directory (owner, Dec 2026: avatars "so that when we see who is in the loop we can
// easily recognize them"): recorded at sign-in for verified Yondr accounts only, never in the session, served to
// signed-in staff only, lh3.googleusercontent.com only, and never failing a sign-in or a directory answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { b64u, decode, signES256 } from '../src/jwt.js';
import { activePeople, cleanPhoto, KV_DATA, KV_PHOTOS, lookup, photosFor, recordPhoto } from '../src/directory.js';

const now = () => Math.floor(Date.now() / 1000);
const PHOTO = 'https://lh3.googleusercontent.com/a/ACg8ocExample=s96-c';
function kv(init = {}) {
  const m = new Map(Object.entries(init).map(([k, v]) => [k, JSON.stringify(v)]));
  let writes = 0;
  return {
    get: async (k, t) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null),
    put: async (k, v) => void (writes++, m.set(k, v)),
    m,
    writes: () => writes,
  };
}
async function ecKeys() {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { ...(await crypto.subtle.exportKey('jwk', kp.privateKey)), kid: 'k1' };
}
const quiet = (fn) => async () => {
  const w = console.warn, e = console.error, l = console.log;
  console.warn = console.error = console.log = () => {};
  try { await fn(); } finally { console.warn = w; console.error = e; console.log = l; }
};

test('only Google photo addresses are kept', () => {
  assert.equal(cleanPhoto(PHOTO), PHOTO);
  for (const bad of ['http://lh3.googleusercontent.com/a/x', 'https://evil.example/a.png', 'https://lh3.googleusercontent.com.evil.example/a', 'https://user@lh3.googleusercontent.com/a', 'javascript:alert(1)', '', null, 'https://lh3.googleusercontent.com:8443/a'])
    assert.equal(cleanPhoto(bad), '', String(bad));
});

test('recordPhoto: written when new or changed, skipped when the same, forgotten when Google sends none', async () => {
  const env = { DIRECTORY: kv() };
  assert.equal(await recordPhoto(env, 'sam@overyondr.com', PHOTO, { now: '2026-12-01T00:00:00.000Z' }), true);
  assert.equal(await recordPhoto(env, 'sam@overyondr.com', PHOTO, { now: '2026-12-02T00:00:00.000Z' }), false, 'same photo, a day later: no write');
  assert.equal(await recordPhoto(env, 'sam@overyondr.com', PHOTO, { now: '2026-12-09T00:00:00.000Z' }), true, 'a week later: refreshed');
  assert.equal(await recordPhoto(env, 'sam@overyondr.com', PHOTO + 'x', { now: '2026-12-09T01:00:00.000Z' }), true, 'changed');
  assert.equal(await recordPhoto(env, 'pat@overyondr.com', 'https://evil.example/p.png'), false, 'not a Google photo: nothing stored');
  assert.deepEqual(Object.keys(JSON.parse(env.DIRECTORY.m.get(KV_PHOTOS))), ['sam@overyondr.com']);
  assert.equal(await recordPhoto(env, 'sam@overyondr.com', null), true, 'no picture any more: forgotten');
  assert.deepEqual(JSON.parse(env.DIRECTORY.m.get(KV_PHOTOS)), {});
  assert.equal(await recordPhoto({}, 'sam@overyondr.com', PHOTO), false, 'no directory: nothing to do');
});

test('the directory answers carry `photo` ("" until someone signs in); photosFor covers anyone who signed in', async () => {
  const env = {
    DIRECTORY: kv({
      [KV_DATA]: { updated: 't', people: [{ name: 'Sam Lee', email: 'sam@overyondr.com', title: 'Designer', active: true }, { name: 'Pat Kim', email: 'pat@overyondr.com', title: '', active: false }] },
      [KV_PHOTOS]: { 'sam@overyondr.com': { url: PHOTO, at: 't' }, 'nia@overyondr.com': { url: PHOTO + 'n', at: 't' }, 'bad@overyondr.com': { url: 'https://evil.example/x', at: 't' } },
    }),
  };
  const out = await activePeople(env);
  assert.deepEqual(out.people, [{ name: 'Sam Lee', email: 'sam@overyondr.com', title: 'Designer', team: '', manager: '', photo: PHOTO }]);
  assert.equal((await lookup(env, ['pat@overyondr.com']))[0].photo, '');
  assert.deepEqual(await photosFor(env, ['SAM@overyondr.com', 'nia@overyondr.com', 'pat@overyondr.com']), { 'sam@overyondr.com': PHOTO, 'nia@overyondr.com': PHOTO + 'n' });
  assert.deepEqual(Object.keys(await photosFor(env, [''])).sort(), ['nia@overyondr.com', 'sam@overyondr.com'], 'no list: everyone with a photo, never a bad address');
  // A KV hiccup on the photos never fails the directory.
  const flaky = { DIRECTORY: { ...env.DIRECTORY, get: async (k, t) => { if (k === KV_PHOTOS) throw new Error('KV down'); return env.DIRECTORY.get(k, t); } } };
  await quiet(async () => assert.equal((await activePeople(flaky)).people[0].photo, ''))();
});

test('/api/people/photos: signed in only, credentialed CORS for overyondrdev.com', async () => {
  const worker = (await import('../src/index.js')).default;
  const priv = await ecKeys();
  const env = { SITE_DOMAIN: 'overyondrdev.com', SESSION_PRIVATE_JWK: JSON.stringify(priv), DIRECTORY: kv({ [KV_PHOTOS]: { 'sam@overyondr.com': { url: PHOTO, at: 't' } }, 'directory:meta': { last_attempt: new Date().toISOString() } }) };
  const origin = 'https://requests.overyondrdev.com';
  const out = await worker.fetch(new Request('https://auth.overyondrdev.com/api/people/photos?emails=sam@overyondr.com', { headers: { origin } }), env, { waitUntil() {} });
  assert.equal(out.status, 401);
  const tok = await signES256({ typ: 'session', iss: 'https://auth.overyondrdev.com', aud: 'overyondrdev.com', email: 'pat@overyondr.com', iat: now(), exp: now() + 3600 }, priv);
  const r = await worker.fetch(new Request('https://auth.overyondrdev.com/api/people/photos?emails=sam@overyondr.com', { headers: { origin, cookie: `yondr_session=${tok}` } }), env, { waitUntil() {} });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { photos: { 'sam@overyondr.com': PHOTO } });
  assert.equal(r.headers.get('access-control-allow-origin'), origin);
  assert.equal(r.headers.get('access-control-allow-credentials'), 'true');
  assert.equal(r.headers.get('cache-control'), 'private, max-age=300');
});

async function googleToken(claims) {
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const pub = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'g1' };
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const head = enc({ alg: 'RS256', kid: 'g1', typ: 'JWT' });
  const body = enc(claims);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(`${head}.${body}`));
  return { token: `${head}.${body}.${b64u(sig)}`, keys: [pub] };
}

test('sign-in records the photo in the background; the session is exactly as before (no picture)', quiet(async () => {
  const worker = (await import('../src/index.js')).default;
  const priv = await ecKeys();
  const flow = await signES256({ typ: 'flow', state: 's1', nonce: 'n1', v: 'verifier', r: 'https://requests.overyondrdev.com/', iat: now(), exp: now() + 600 }, priv);
  const g = await googleToken({ iss: 'https://accounts.google.com', aud: 'cid', sub: '123', email: 'sam@overyondr.com', email_verified: true, hd: 'overyondr.com', nonce: 'n1', exp: now() + 300, name: 'Sam Lee', picture: PHOTO });
  const real = globalThis.fetch;
  globalThis.fetch = async (url) =>
    String(url).includes('/token') ? Response.json({ id_token: g.token }) : Response.json({ keys: g.keys });
  const waits = [];
  const env = { SITE_DOMAIN: 'overyondrdev.com', ALLOWED_EMAIL_DOMAINS: 'overyondr.com', GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec', SESSION_PRIVATE_JWK: JSON.stringify(priv), DIRECTORY: kv() };
  try {
    const r = await worker.fetch(new Request('https://auth.overyondrdev.com/callback?state=s1&code=c1', { headers: { cookie: `yondr_auth_flow=${flow}` } }), env, { waitUntil: (p) => waits.push(p) });
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('location'), 'https://requests.overyondrdev.com/');
    const session = r.headers.getSetCookie().find((c) => c.startsWith('yondr_session='));
    const claims = decode(session.split(';')[0].slice('yondr_session='.length)).payload;
    assert.deepEqual(Object.keys(claims).sort(), ['aud', 'email', 'exp', 'iat', 'iss', 'name', 'nbf', 'sub', 'typ']);
    await Promise.all(waits);
    assert.deepEqual(JSON.parse(env.DIRECTORY.m.get(KV_PHOTOS))['sam@overyondr.com'].url, PHOTO);
    // KV failing to write never fails the sign-in.
    const broken = { ...env, DIRECTORY: { get: async () => { throw new Error('KV down'); }, put: async () => {} } };
    const flow2 = await signES256({ typ: 'flow', state: 's1', nonce: 'n1', v: 'verifier', r: 'https://requests.overyondrdev.com/', iat: now(), exp: now() + 600 }, priv);
    const w2 = [];
    const r2 = await worker.fetch(new Request('https://auth.overyondrdev.com/callback?state=s1&code=c1', { headers: { cookie: `yondr_auth_flow=${flow2}` } }), broken, { waitUntil: (p) => w2.push(p) });
    assert.equal(r2.status, 302);
    await Promise.all(w2); // resolves: the error is logged, not thrown
  } finally {
    globalThis.fetch = real;
  }
}));

// UI kit avatars (handbook 13 "UI kit", 12 Dec 2026): every portal asks for photos from its own origin, so the photos
// API must answer every *.overyondrdev.com portal (and staging twin) with credentialed CORS, read-only, and nobody else.
test('/api/people/photos: credentialed CORS for every portal origin, none for anyone else; GET only, signed in only', async () => {
  const worker = (await import('../src/index.js')).default;
  const priv = await ecKeys();
  const env = { SITE_DOMAIN: 'overyondrdev.com', SESSION_PRIVATE_JWK: JSON.stringify(priv), DIRECTORY: kv({ [KV_PHOTOS]: { 'sam@overyondr.com': { url: PHOTO, at: 't' } }, 'directory:meta': { last_attempt: new Date().toISOString() } }) };
  const tok = await signES256({ typ: 'session', iss: 'https://auth.overyondrdev.com', aud: 'overyondrdev.com', email: 'pat@overyondr.com', iat: now(), exp: now() + 3600 }, priv);
  const get = (origin, extra = {}) => worker.fetch(new Request('https://auth.overyondrdev.com/api/people/photos', { ...extra, headers: { origin, cookie: `yondr_session=${tok}`, ...(extra.headers || {}) } }), env, { waitUntil() {} });
  const portals = ['https://overyondrdev.com', 'https://www.overyondrdev.com', 'https://requests.overyondrdev.com', 'https://tasks.overyondrdev.com', 'https://assets.overyondrdev.com',
    'https://ads.overyondrdev.com', 'https://feedback.overyondrdev.com', 'https://ops.overyondrdev.com', 'https://staging-requests.overyondrdev.com', 'https://staging-assets.overyondrdev.com'];
  for (const origin of portals) {
    const r = await get(origin);
    assert.equal(r.status, 200, origin);
    assert.equal(r.headers.get('access-control-allow-origin'), origin, origin);
    assert.equal(r.headers.get('access-control-allow-credentials'), 'true', origin);
    assert.equal(r.headers.get('access-control-allow-methods'), 'GET', `${origin}: read-only`);
    assert.match(r.headers.get('vary') || '', /Origin/, origin);
    const pre = await worker.fetch(new Request('https://auth.overyondrdev.com/api/people/photos', { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'GET' } }), env, { waitUntil() {} });
    assert.equal(pre.status, 204, `${origin}: preflight`);
    assert.equal(pre.headers.get('access-control-allow-origin'), origin);
  }
  for (const origin of ['https://evil.example', 'https://overyondrdev.com.evil.example', 'http://requests.overyondrdev.com', 'https://evil-overyondrdev.com', 'null']) {
    const r = await get(origin);
    assert.equal(r.headers.get('access-control-allow-origin'), null, `${origin} gets no CORS`);
    assert.equal(r.headers.get('access-control-allow-credentials'), null, origin);
  }
});
