// The hub behind the Yondr home (src/worker/hub.js) and its routes in the Worker (src/worker/index.js), with fake
// service bindings: what each portal is sent (only the person's yondr_session), timeouts and the quiet drop-out, the
// 30 s per-person cache, the merge and order of "needs you", the flow, apps per role, search, CORS, and the sign-in on
// the home (/), /home-next (now a 301 to /) and /api/hub/*. Fictional people only. Runs in `npm test` (and so in `npm run build` and CI).
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import worker from '../src/worker/index.js';
import {
  appsFor, corsFor, flowFor, hubInbox, hubMe, hubSearch, isSimple, matchPeople, mergeNeeds, portalRequest, resetHubCache, safeUrl, summaries, upcomingFor, zone,
} from '../src/worker/hub.js';

const LEE = 'lee.lead@overyondr.com';     // marketing lead: Requests, Tasks owner, Ads editor, feedback admin
const SAM = 'sam.requester@overyondr.com'; // a requester: Requests and the Asset Library only

// ---------------------------------------------------------------- a signed session, as yondr-auth issues it
const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const PUBLIC_JWK = JSON.stringify({ ...(await crypto.subtle.exportKey('jwk', keys.publicKey)), kid: 'test-key' });
const b64u = (b) => Buffer.from(b).toString('base64url');
async function session(email) {
  const h = b64u(JSON.stringify({ alg: 'ES256', kid: 'test-key', typ: 'JWT' }));
  const p = b64u(JSON.stringify({ typ: 'session', iss: 'https://auth.overyondrdev.com', aud: 'overyondrdev.com', exp: Date.now() / 1000 + 3600, email, name: 'Test' }));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${b64u(sig)}`;
}
const emailOf = (req) => {
  const m = /yondr_session=([^;]+)/.exec(req.headers.get('cookie') || '');
  return m ? JSON.parse(Buffer.from(m[1].split('.')[1], 'base64url').toString()).email : null;
};

// ---------------------------------------------------------------- fake portals (each portal's Hub entrypoint)
const today = new Date().toISOString().slice(0, 10);
const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
const DATA = {
  requests: {
    [LEE]: { portal: 'requests', role: 'lead', unread: 2, counts: { needs_you: 2 }, needs_you: [
      { id: 'MR-12', kind: 'approval', title: 'Spring webinar slides', url: 'https://requests.overyondrdev.com/requests/MR-12', stage: 'approval', label: 'Needs your approval', action: 'Approve', at: '2026-12-12T10:00:00Z', from: 'jo.patel@overyondr.com' },
      { id: 'MR-9', kind: 'release_check', title: 'Open house one-pager', url: 'javascript:alert(1)', stage: 'approval', label: 'Media release to check', action: 'Check', at: '2026-12-10T10:00:00Z' },
    ], mine: [{ id: 'MR-3', kind: 'request', title: 'Customer story video', url: 'https://requests.overyondrdev.com/requests/MR-3', stage: 'request', label: 'Queued', at: '2026-12-01T00:00:00Z' }] },
    [SAM]: { portal: 'requests', role: 'requester', unread: 0, counts: { needs_you: 1 }, needs_you: [
      { id: 'MR-5', kind: 'round', title: 'Education flyer', url: 'https://requests.overyondrdev.com/requests/MR-5', stage: 'review', label: 'Ready for your review', action: 'Review', at: '2026-12-11T00:00:00Z' },
    ], mine: [] },
  },
  tasks: {
    [LEE]: { portal: 'tasks', role: 'owner', unread: 1, counts: { needs_you: 2 }, needs_you: [
      { id: 't1', kind: 'task_due', title: 'Write the email copy', url: 'https://tasks.overyondrdev.com/t/t1', stage: 'tasks', label: 'Pouch 3 · overdue', due: yesterday, late: true },
      { id: 't2', kind: 'task_due', title: 'Booth sign-off', url: 'https://tasks.overyondrdev.com/t/t2', stage: 'tasks', label: 'Launch · due today', due: today },
    ], week: [{ date: today, items: [{ id: 't2', title: 'Booth sign-off', url: 'https://tasks.overyondrdev.com/t/t2', stage: 'tasks', due: today }] }], pulse: { projects: 3, on_track: 2, at_risk: 1, off_track: 0, overdue: 1 } },
    [SAM]: { portal: 'tasks', role: null, unread: 0, counts: { needs_you: 0 }, needs_you: [], week: [], mine: [], pulse: null },
  },
  assets: {
    [LEE]: { portal: 'assets', role: 'admin', counts: { needs_you: 1 }, needs_you: [{ id: 'a1', kind: 'asset_review', title: 'Education flyer v3', url: 'https://assets.overyondrdev.com/a/a1/flyer', stage: 'review', action: 'Review', at: '2026-12-11T00:00:00Z' }],
      recent: [{ id: 'a2', kind: 'published', title: 'Back-to-school post', url: 'https://assets.overyondrdev.com/a/a2/post', stage: 'library', label: 'Photo · published' }] },
    [SAM]: { portal: 'assets', role: 'viewer', counts: { needs_you: 0 }, needs_you: [], recent: [] },
  },
  ads: {
    [LEE]: { portal: 'ads', role: 'editor', counts: { needs_you: 1 }, needs_you: [{ id: 'q1', kind: 'ads_review', title: 'Q1 Entertainment', url: 'https://ads.overyondrdev.com/c/q1/ads', stage: 'review', action: 'Review' }] },
    [SAM]: { portal: 'ads', role: 'viewer', counts: { needs_you: 0 }, needs_you: [] },
  },
  feedback: {
    [LEE]: { portal: 'feedback', role: 'admin', counts: { needs_you: 1 }, needs_you: [{ id: 'feedback-4', kind: 'feedback_assigned', title: 'Pricing page spacing', url: 'https://feedback.overyondrdev.com/admin#inbox', stage: 'off', action: 'Open' }] },
    [SAM]: { portal: 'feedback', role: null, counts: { needs_you: 0 }, needs_you: [] },
  },
  schedule: {
    [LEE]: { portal: 'schedule', role: 'viewer', counts: { needs_you: 0 }, needs_you: [], key_dates: [{ id: 'm1', title: 'Website V1.5 live', date: '2027-01-15', url: 'https://schedule.overyondrdev.com/' }] },
    [SAM]: { portal: 'schedule', role: null, counts: {}, needs_you: [], key_dates: [] },
  },
};
const SEARCH = {
  requests: [{ type: 'request', id: 'MR-12', title: 'ASCD booth deck', subtitle: 'MR-12 · Awaiting approval', url: 'https://requests.overyondrdev.com/requests/MR-12' }],
  tasks: [{ type: 'project', id: 'p1', title: 'ASCD 2027', subtitle: 'Project', url: 'https://tasks.overyondrdev.com/p/p1/board' }],
  assets: [{ type: 'asset', id: 'a9', title: 'ASCD banner', subtitle: 'Photo', url: 'https://evil.example.com/a9' }],
};
function fakePortal(id, opts = {}) {
  const calls = [];
  return {
    calls,
    async fetch(req) {
      const u = new URL(req.url);
      calls.push({ host: u.host, path: u.pathname + u.search, cookie: req.headers.get('cookie') });
      if (opts.slow) await new Promise((r) => setTimeout(r, opts.slow));
      if (opts.fail) return new Response('{"error":"down"}', { status: 500 });
      const email = emailOf(req);
      if (!email) return Response.json({ error: 'sign in' }, { status: 401 });
      if (u.pathname === '/api/hub/summary') return Response.json(DATA[id][email] || { portal: id, role: null, counts: {}, needs_you: [] });
      if (u.pathname === '/api/hub/search') return Response.json({ results: email === LEE ? SEARCH[id] || [] : [] });
      return Response.json({ error: 'Not found' }, { status: 404 });
    },
  };
}
const fakeOps = { calls: 0, async fetch() { this.calls++; return Response.json({ all_up: false, incidents: [{ open: true, text: 'Ad Library is slow. The team is looking at it.' }], updated_at: '2026-12-13T00:00:00Z' }); } };
const fakeAuth = { async fetch(req) {
  if (!emailOf(req)) return Response.json({ error: 'sign in' }, { status: 401 });
  return Response.json({ people: [
    { name: 'Lee Lead', email: LEE, title: 'Marketing lead', team: 'Marketing' },
    { name: 'Sam Requester', email: SAM, title: 'Account executive', team: 'Sales' },
    { name: 'Jo Patel', email: 'jo.patel@overyondr.com', title: 'Events manager', team: 'Events' },
  ] });
} };

let env;
function makeEnv(overrides = {}) {
  const e = { YONDR_AUTH_PUBLIC_JWK: PUBLIC_JWK, ALLOWED_EMAIL_DOMAINS: 'overyondr.com', OPS: fakeOps, AUTH: fakeAuth };
  for (const id of Object.keys(DATA)) e['HUB_' + id.toUpperCase()] = fakePortal(id, overrides[id]);
  e.ASSETS = { fetch: async (req) => (new URL(req.url).pathname.startsWith('/portal')
    ? new Response(`<html><body>page ${new URL(req.url).pathname}</body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8' } })
    : new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } })) };
  return e;
}
const asPerson = async (email, path = '/api/hub/me', headers = {}) =>
  new Request('https://overyondrdev.com' + path, { headers: { cookie: `theme=dark; other=secret; yondr_session=${await session(email)}`, ...headers } });

beforeEach(() => { resetHubCache(); env = makeEnv(); fakeOps.calls = 0; });

// ---------------------------------------------------------------- what is sent
test('each portal is asked over its binding with ONLY the person’s yondr_session', async () => {
  const req = await asPerson(LEE);
  await summaries(env, req, LEE, 'America/Chicago');
  for (const id of Object.keys(DATA)) {
    const [c] = env['HUB_' + id.toUpperCase()].calls;
    assert.match(c.cookie, /^yondr_session=[\w-]+\.[\w-]+\.[\w-]+$/, `${id} got ${c.cookie}`);
    assert.ok(!c.cookie.includes('other=secret'));
    assert.equal(c.path.split('?')[0], '/api/hub/summary');
  }
  assert.equal(env.HUB_TASKS.calls[0].path, '/api/hub/summary?tz=America%2FChicago'); // only Tasks needs your time zone
  const r = portalRequest({ host: 'requests.overyondrdev.com' }, '/api/hub/summary', 'abc');
  assert.equal([...r.headers.keys()].sort().join(','), 'accept,cookie,user-agent');
});

test('a slow or failing portal drops out quietly; the rest still answer', async () => {
  env = makeEnv({ ads: { slow: 2500 }, feedback: { fail: true } });
  const t0 = Date.now();
  const out = await summaries(env, await asPerson(LEE), LEE);
  assert.ok(Date.now() - t0 < 2300, 'waited past the 1.5 s timeout');
  assert.deepEqual(out.partial.sort(), ['ads', 'feedback']);
  assert.ok(out.summaries.requests && out.summaries.tasks && out.summaries.assets);
  const me = await hubMe(env, await asPerson(LEE), LEE, 'UTC');
  assert.deepEqual(me.partial.sort(), ['ads', 'feedback']);
  assert.equal(me.apps.find((a) => a.id === 'ads'), undefined); // no answer: no Ads tile with a stale count
});

test('summaries are cached 30 s per person (complete answers only)', async () => {
  const req = await asPerson(LEE);
  await summaries(env, req, LEE);
  await summaries(env, req, LEE);
  assert.equal(env.HUB_REQUESTS.calls.length, 1);
  await summaries(env, await asPerson(SAM), SAM);
  assert.equal(env.HUB_REQUESTS.calls.length, 2); // another person: asked again
  env = makeEnv({ ads: { fail: true } });
  resetHubCache();
  await summaries(env, req, LEE);
  await summaries(env, req, LEE);
  assert.equal(env.HUB_REQUESTS.calls.length, 2); // with a portal missing, nothing is kept
});

// ---------------------------------------------------------------- /me
test('me: the name from the directory, apps with counts, status; a requester gets the simple set', async () => {
  const lee = await hubMe(env, await asPerson(LEE), LEE, 'UTC');
  assert.equal(lee.name, 'Lee Lead');
  assert.equal(lee.first, 'Lee');
  assert.equal(lee.simple, false);
  assert.deepEqual(lee.apps.map((a) => a.id), ['requests', 'tasks', 'assets', 'ads', 'website', 'builder', 'feedback', 'schedule', 'cards', 'status']);
  assert.equal(lee.apps.find((a) => a.id === 'requests').count, 2);
  assert.equal(lee.status.all_up, false);
  assert.equal(lee.needs_you, 7);

  const sam = await hubMe(env, await asPerson(SAM), SAM, 'UTC');
  assert.equal(sam.simple, true);
  assert.deepEqual(sam.apps.map((a) => a.id), ['requests', 'assets', 'website', 'builder', 'cards', 'status']); // no Tasks, Ads, Feedback or Schedule
  assert.equal(sam.roles.tasks, null);
});

test('isSimple and appsFor (pure)', () => {
  assert.equal(isSimple({ requests: { role: 'requester' } }), true);
  assert.equal(isSimple({ requests: { role: 'requester' }, tasks: { role: 'member' } }), false);
  assert.equal(isSimple({ requests: { role: 'marketing' } }), false);
  const apps = appsFor({ ads: { role: 'viewer', counts: { needs_you: 1 } } });
  assert.ok(apps.some((a) => a.id === 'ads'), 'a viewer with something for them still sees the app');
});

// ---------------------------------------------------------------- /inbox
test('inbox: one thing at a time, in the right order, with names; links checked', async () => {
  const ib = await hubInbox(env, await asPerson(LEE), LEE, 'UTC');
  const order = ib.needs_you.map((x) => x.key);
  assert.equal(order[0], 'tasks:t1'); // late first
  assert.equal(order[1], 'tasks:t2'); // due today
  assert.equal(order[2], 'requests:MR-12'); // then approvals
  const mr12 = ib.needs_you[2];
  assert.equal(mr12.from_name, 'Jo Patel');
  assert.equal(mr12.source, 'Requests');
  assert.equal(ib.needs_you.find((x) => x.id === 'MR-9').url, 'https://requests.overyondrdev.com/'); // javascript: never passes
  assert.deepEqual(ib.flow.stages.map((s) => s.id), ['request', 'approval', 'tasks', 'review', 'library']);
  assert.equal(ib.flow.stages.find((s) => s.id === 'review').you, 2);
  assert.equal(ib.flow.stages.find((s) => s.id === 'library').items[0].title, 'Back-to-school post');
  assert.deepEqual(ib.flow.off.map((x) => x.title), ['Pricing page spacing']);
  assert.equal(ib.week[0].items[0].title, 'Booth sign-off');
  assert.equal(ib.upcoming.source, 'schedule');
  assert.equal(ib.upcoming.items[0].title, 'Website V1.5 live');
});

test('inbox: Sam sees only Sam’s things; no schedule, so the owner-edited list', async () => {
  const ib = await hubInbox(env, await asPerson(SAM), SAM, 'UTC');
  assert.deepEqual(ib.needs_you.map((x) => x.key), ['requests:MR-5']);
  assert.equal(ib.week.length, 0);
  assert.equal(ib.upcoming.source, 'list');
  assert.ok(!JSON.stringify(ib).includes('Spring webinar'));
});

test('merge, flow and upcoming (pure)', () => {
  const sums = { a: { needs_you: [{ id: 1, title: 'X', url: 'https://requests.overyondrdev.com/r/1', kind: 'approval' }] },
    b: { needs_you: [{ id: 2, title: 'X', url: 'https://requests.overyondrdev.com/r/1', kind: 'round' }] } };
  assert.equal(mergeNeeds(sums, today).length, 1); // the same thing twice shows once
  const flow = flowFor({}, [], today);
  assert.equal(flow.stages.length, 5);
  const up = upcomingFor({}, '2026-12-13', { items: [{ title: 'Old', date: '2026-12-01' }, { title: 'Kickoff', date: '2027-01-12' }, { title: 'Bad', date: 'soon' }] });
  assert.deepEqual(up.items.map((d) => d.title), ['Kickoff']);
});

test('safeUrl, zone and CORS (pure)', () => {
  assert.equal(safeUrl('https://tasks.overyondrdev.com/t/1', '/'), 'https://tasks.overyondrdev.com/t/1');
  assert.equal(safeUrl('/website', '/'), '/website');
  for (const bad of ['javascript:alert(1)', 'https://evil.example.com/', '//evil.example.com', 'http://tasks.overyondrdev.com/', 'https://overyondrdev.com.evil.io/'])
    assert.equal(safeUrl(bad, 'FALLBACK'), 'FALLBACK', bad);
  assert.equal(zone('Europe/London'), 'Europe/London');
  assert.equal(zone('Nope/Nope'), 'UTC');
  assert.equal(corsFor('https://tasks.overyondrdev.com')['access-control-allow-origin'], 'https://tasks.overyondrdev.com');
  assert.deepEqual(corsFor('https://evil.example.com'), {});
  assert.deepEqual(corsFor('https://overyondrdev.com.evil.io'), {});
});

// ---------------------------------------------------------------- /search
test('search: each portal as the person, plus people and pages; foreign links dropped', async () => {
  const s = await hubSearch(env, await asPerson(LEE, '/api/hub/search?q=ascd'), LEE, 'ascd');
  const ids = s.groups.map((g) => g.id);
  assert.deepEqual(ids, ['requests', 'tasks', 'assets']);
  assert.equal(s.groups[2].results[0].url, 'https://assets.overyondrdev.com/'); // the evil link became the portal's home
  assert.equal(env.HUB_TASKS.calls[0].path, '/api/hub/search?q=ascd');
  const sam = await hubSearch(env, await asPerson(SAM), SAM, 'ascd');
  assert.deepEqual(sam.groups, []); // portals answer for Sam: nothing
  const ppl = await hubSearch(env, await asPerson(SAM), SAM, 'jo pat');
  assert.deepEqual(ppl.groups.map((g) => g.id), ['people']);
  assert.equal(ppl.groups[0].results[0].title, 'Jo Patel');
  assert.deepEqual((await hubSearch(env, await asPerson(SAM), SAM, 'j')).groups, []);
  assert.equal(matchPeople([{ name: 'A B', email: 'a@x' }], 'b')[0].email, 'a@x');
});

// ---------------------------------------------------------------- through the Worker
test('the Worker: signed out, the home is a 302 to sign-in, /home-next a 301 to / and /api/hub/* a 401', async () => {
  for (const host of ['overyondrdev.com', 'www.overyondrdev.com']) {
    for (const p of ['/', '/classic']) {
      const page = await worker.fetch(new Request(`https://${host}${p}`), env);
      assert.equal(page.status, 302);
      assert.match(page.headers.get('location'), /^https:\/\/auth\.overyondrdev\.com\/login\?return=/);
    }
    const old = await worker.fetch(new Request(`https://${host}/home-next`), env);
    assert.equal(old.status, 301);
    assert.equal(old.headers.get('location'), `https://${host}/`);
    for (const p of ['/api/hub/me', '/api/hub/inbox', '/api/hub/search?q=ab']) assert.equal((await worker.fetch(new Request(`https://${host}${p}`), env)).status, 401);
  }
});

test('the Worker: signed in, the hub answers JSON (no-store), / serves the home and /home-next 301s to /', async () => {
  const r = await worker.fetch(await asPerson(LEE, '/api/hub/me?tz=UTC'), env);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('cache-control'), /no-store/);
  assert.equal((await r.json()).first, 'Lee');
  for (const p of ['/', '/classic']) {
    const page = await worker.fetch(await asPerson(LEE, p), env).catch((e) => e);
    // HTMLRewriter exists only in workerd; the route itself is what matters here.
    if (page instanceof Error) assert.match(page.message, /HTMLRewriter/);
    else assert.equal(page.status, 200);
  }
  const old = await worker.fetch(await asPerson(LEE, '/home-next'), env);
  assert.equal(old.status, 301);
  assert.equal(old.headers.get('location'), 'https://overyondrdev.com/');
  const post = await worker.fetch(new Request('https://overyondrdev.com/api/hub/me', { method: 'POST', headers: (await asPerson(LEE)).headers }), env);
  assert.equal(post.status, 405);
});

test('the Worker: CORS only for *.overyondrdev.com, preflight before sign-in', async () => {
  const ok = await worker.fetch(new Request('https://overyondrdev.com/api/hub/search', { method: 'OPTIONS', headers: { origin: 'https://tasks.overyondrdev.com', 'access-control-request-method': 'GET' } }), env);
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://tasks.overyondrdev.com');
  assert.equal(ok.headers.get('access-control-allow-credentials'), 'true');
  const bad = await worker.fetch(new Request('https://overyondrdev.com/api/hub/search', { method: 'OPTIONS', headers: { origin: 'https://evil.example.com' } }), env);
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
  const get = await worker.fetch(await asPerson(LEE, '/api/hub/me', { origin: 'https://requests.overyondrdev.com' }), env);
  assert.equal(get.headers.get('access-control-allow-origin'), 'https://requests.overyondrdev.com');
  const foreign = await worker.fetch(await asPerson(LEE, '/api/hub/me', { origin: 'https://evil.example.com' }), env);
  assert.equal(foreign.headers.get('access-control-allow-origin'), null);
});

test('the hub is only on the Dev Portal host, not on v1.', async () => {
  const r = await worker.fetch(await (async () => new Request('https://v1.overyondrdev.com/api/hub/me', { headers: (await asPerson(LEE)).headers }))(), env);
  assert.equal(r.status, 404);
  assert.equal(r.headers.get('content-type'), 'text/plain');
});

test('Yondr Ops shows for the feedback tool\'s owner only (owner, 26 Dec 2026: "just me")', () => {
  const ids = (sums) => appsFor(sums).map((a) => a.id);
  assert.ok(ids({ feedback: { role: 'owner', counts: { needs_you: 0 } } }).includes('ops'));
  assert.ok(!ids({ feedback: { role: 'admin', counts: { needs_you: 3 } } }).includes('ops'), 'admins do not see it');
  assert.ok(!ids({ feedback: { role: null, counts: { needs_you: 2 } } }).includes('ops'), 'needs-you items in feedback do not show it');
  assert.ok(!ids({}).includes('ops'), 'feedback unreachable: hidden');
  const ops = appsFor({ feedback: { role: 'owner' } }).find((a) => a.id === 'ops');
  assert.equal(ops.url, 'https://ops.overyondrdev.com/');
  assert.equal(ops.count, 0);
});
