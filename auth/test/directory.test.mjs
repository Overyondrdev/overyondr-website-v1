import test from 'node:test';
import assert from 'node:assert/strict';
import { columns, parseRows, merge, syncDirectory, activePeople, lookup, teams, KV_DATA } from '../src/directory.js';

const header = ['First', 'Last Name', 'City', 'State', 'Country', 'Phone #', 'E-Mail', 'Title'];
const row = (f, l, e, t = 'Manager') => [f, l, 'Somewhere', 'n/a', 'USA', '555 - 0100', e, t];

function kv() {
  const m = new Map();
  return { get: async (k, t) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => void m.set(k, v), m };
}

test('columns are found by header name', () => {
  assert.deepEqual(columns(header), { first: 0, last: 1, email: 6, title: 7, team: -1, manager: -1, vertical: -1, region: -1 });
  assert.equal(columns(['Name', 'Phone']), null);
});

test('rows: keeps name, email and title only; skips bad emails; no phone or city', () => {
  const { people, skipped } = parseRows([header, row('Sam', 'Lee', ' Sam@Overyondr.com '), row('Pat', 'Kim', 'pat@gmail.com'), row('', '', ''), row('Ana', 'Ruiz', 'not-an-email')]);
  assert.deepEqual(people, [{ first: 'Sam', last: 'Lee', name: 'Sam Lee', email: 'sam@overyondr.com', title: 'Manager' }]);
  assert.deepEqual(skipped, [3, 5]);
  assert.ok(!JSON.stringify(people).includes('555'));
  assert.ok(!JSON.stringify(people).includes('Somewhere'));
});

test('merge: added, changed, leavers kept inactive', () => {
  const a = parseRows([header, row('Sam', 'Lee', 'sam@overyondr.com'), row('Pat', 'Kim', 'pat@overyondr.com')]).people;
  const first = merge([], a, 't1');
  assert.deepEqual(first.added.sort(), ['pat@overyondr.com', 'sam@overyondr.com']);
  const b = parseRows([header, row('Sam', 'Lee', 'sam@overyondr.com', 'Director')]).people;
  const second = merge(first.people, b, 't2');
  assert.deepEqual(second.changed, ['sam@overyondr.com']);
  assert.deepEqual(second.removed, ['pat@overyondr.com']);
  const pat = second.people.find((p) => p.email === 'pat@overyondr.com');
  assert.equal(pat.active, false);
  assert.equal(pat.left, 't2');
});

test('merge guard: refuses to remove more than 20 % at once', () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ first: 'P' + i, last: 'X', name: 'P' + i + ' X', email: `p${i}@overyondr.com`, title: '' }));
  const base = merge([], many).people;
  assert.equal(merge(base, many.slice(0, 15)).guard, true); // 25 % gone
  assert.ok(!merge(base, many.slice(0, 17)).guard); // 15 % gone
});

test('sync: not set up is reported, nothing stored', async () => {
  const env = { DIRECTORY: kv() };
  const m = await syncDirectory(env);
  assert.equal(m.ok, false);
  assert.match(m.error, /Not set up/);
  assert.equal(env.DIRECTORY.m.has(KV_DATA), false);
});

test('sync: reads the sheet with a service account token and stores active people', async () => {
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const der = Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64');
  const sa = JSON.stringify({ client_email: 'reader@example.iam.gserviceaccount.com', private_key: `-----BEGIN PRIVATE KEY-----\n${der}\n-----END PRIVATE KEY-----\n` }); // generated at test time, not a real key. secret-scan: allow
  const calls = [];
  const fetchFn = async (url, init = {}) => {
    calls.push(String(url));
    if (String(url).includes('oauth2')) {
      assert.match(String(init.body), /jwt-bearer/);
      return new Response(JSON.stringify({ access_token: 'tok' }), { status: 200 });
    }
    assert.equal(init.headers.authorization, 'Bearer tok');
    return new Response(JSON.stringify({ values: [header, row('Sam', 'Lee', 'sam@overyondr.com'), row('Pat', 'Kim', 'pat@overyondr.com')] }), { status: 200 });
  };
  const env = { DIRECTORY: kv(), DIRECTORY_SA_KEY: sa, DIRECTORY_SHEET_ID: 'sheet123' };
  const m = await syncDirectory(env, { fetchFn });
  assert.equal(m.ok, true);
  assert.equal(m.active, 2);
  assert.ok(calls[1].includes('/spreadsheets/sheet123/values/'));
  const out = await activePeople(env);
  const keys = ['email', 'manager', 'name', 'region', 'team', 'title', 'vertical'];
  assert.deepEqual(out.people.map((p) => Object.keys(p).sort()), [keys, keys]);
  assert.deepEqual([out.people[0].team, out.people[0].manager], ['', '']); // no Team column yet: empty, never missing
  assert.equal((await lookup(env, ['PAT@overyondr.com']))[0].name, 'Pat Kim');
});

test('API: signed-out gets 401 with CORS only for overyondrdev.com origins', async () => {
  const worker = (await import('../src/index.js')).default;
  const env = { DIRECTORY: kv(), SITE_DOMAIN: 'overyondrdev.com' };
  const r = await worker.fetch(new Request('https://auth.overyondrdev.com/api/people', { headers: { origin: 'https://ads.overyondrdev.com' } }), env, { waitUntil() {} });
  assert.equal(r.status, 401);
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://ads.overyondrdev.com');
  const evil = await worker.fetch(new Request('https://auth.overyondrdev.com/api/people', { headers: { origin: 'https://evil.example' } }), env, { waitUntil() {} });
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  const pre = await worker.fetch(new Request('https://auth.overyondrdev.com/api/people', { method: 'OPTIONS', headers: { origin: 'https://overyondrdev.com' } }), env, {});
  assert.equal(pre.status, 204);
});

test('sync leaves owner-connector data alone until the service account key is set', async () => {
  const env = { DIRECTORY: kv() };
  await env.DIRECTORY.put('directory:meta', JSON.stringify({ source: 'owner-connector', ok: true, active: 5 }));
  const m = await syncDirectory(env);
  assert.equal(m.ok, true);
  assert.equal(JSON.parse(env.DIRECTORY.m.get('directory:meta')).active, 5);
});

test('import script: same rules, writes a KV bulk body, guard refuses mass removal', async () => {
  const { execFileSync, spawnSync } = await import('node:child_process');
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dir-'));
  const rows = (n) => ['First\tLast Name\tE-Mail\tTitle', ...Array.from({ length: n }, (_, i) => `P${i}\tX\tp${i}@overyondr.com\tT`), 'Bad\tRow\tbad@gmail.com\tT'].join('\n');
  fs.writeFileSync(path.join(dir, 'a.tsv'), rows(20));
  fs.writeFileSync(path.join(dir, 'empty.json'), '{}');
  const out = JSON.parse(execFileSync('node', ['scripts/import-directory.mjs', path.join(dir, 'a.tsv'), path.join(dir, 'empty.json')], { stdio: ['ignore', 'pipe', 'ignore'] }));
  const data = JSON.parse(out[0].value);
  const meta = JSON.parse(out[1].value);
  assert.equal(data.people.length, 20);
  assert.equal(meta.source, 'owner-connector');
  assert.deepEqual(meta.skipped_rows, [22]);
  fs.writeFileSync(path.join(dir, 'cur.json'), JSON.stringify({ data, meta }));
  fs.writeFileSync(path.join(dir, 'b.tsv'), rows(10));
  const r = spawnSync('node', ['scripts/import-directory.mjs', path.join(dir, 'b.tsv'), path.join(dir, 'cur.json')]);
  assert.equal(r.status, 2);
  assert.match(String(r.stderr), /Not applied/);
});

// ---- Switch-over from the owner's connector to the service account (DIRECTORY_SA_KEY), same rules as the import.
async function testSa() {
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const der = Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64');
  return JSON.stringify({ client_email: 'reader@example.iam.gserviceaccount.com', private_key: `-----BEGIN PRIVATE KEY-----\n${der}\n-----END PRIVATE KEY-----\n` }); // generated at test time, not a real key. secret-scan: allow
}
const sheetFetch = (values, { sheetStatus = 200 } = {}) => async (url) => (String(url).includes('oauth2')
  ? new Response(JSON.stringify({ access_token: 'tok' }), { status: 200 })
  : new Response(JSON.stringify(sheetStatus === 200 ? { values } : { error: { code: sheetStatus } }), { status: sheetStatus }));
const team = (n) => Array.from({ length: n }, (_, i) => row(`P${i}`, 'X', ` P${i}@Overyondr.com `, ` Title  ${i} `));

test('switch-over: once DIRECTORY_SA_KEY is set, the service account takes over from owner-connector data', async () => {
  const env = { DIRECTORY: kv(), DIRECTORY_SA_KEY: await testSa(), DIRECTORY_SHEET_ID: 'sheet123' };
  const before = merge([], parseRows([header, ...team(20)]).people, 't0').people;
  await env.DIRECTORY.put(KV_DATA, JSON.stringify({ updated: 't0', people: before }));
  await env.DIRECTORY.put('directory:meta', JSON.stringify({ source: 'owner-connector', ok: true, active: 20, last_ok: 't0', history: [] }));
  const m = await syncDirectory(env, { fetchFn: sheetFetch([header, ...team(20), row('New', 'Person', 'new@overyondr.com'), row('Out', 'Side', 'x@gmail.com')]), now: 't1' });
  assert.equal(m.ok, true);
  assert.equal(m.source, 'service-account');
  assert.equal(m.previous_source, 'owner-connector');
  assert.equal(m.source_since, 't1');
  assert.equal(m.last_attempt_source, 'service-account');
  assert.equal(m.active, 21);
  assert.deepEqual(m.skipped_rows, [23]);
  assert.deepEqual(m.last_change.added, ['new@overyondr.com']);
  const stored = JSON.parse(env.DIRECTORY.m.get(KV_DATA));
  const p0 = stored.people.find((p) => p.email === 'p0@overyondr.com');
  assert.deepEqual(Object.keys(p0).sort(), ['active', 'email', 'first', 'last', 'name', 'since', 'title']); // no phone/city
  assert.equal(p0.title, 'Title 0'); // trimmed, spaces collapsed
  assert.equal(p0.since, 't0'); // existing people keep their record
  assert.ok(!JSON.stringify(stored).includes('555') && !JSON.stringify(stored).includes('Somewhere'));
  // Next run: still the service account; source_since unchanged.
  const m2 = await syncDirectory(env, { fetchFn: sheetFetch([header, ...team(20), row('New', 'Person', 'new@overyondr.com')]), now: 't2' });
  assert.equal(m2.source_since, 't1');
});

test('switch-over: a failing service account leaves the owner-connector data alone and says why', async () => {
  const env = { DIRECTORY: kv(), DIRECTORY_SA_KEY: await testSa(), DIRECTORY_SHEET_ID: 'sheet123' };
  await env.DIRECTORY.put(KV_DATA, JSON.stringify({ updated: 't0', people: merge([], parseRows([header, ...team(12)]).people, 't0').people }));
  await env.DIRECTORY.put('directory:meta', JSON.stringify({ source: 'owner-connector', ok: true, active: 12, last_ok: 't0' }));
  const dataBefore = env.DIRECTORY.m.get(KV_DATA);
  const m = await syncDirectory(env, { fetchFn: sheetFetch(null, { sheetStatus: 403 }), now: 't1' });
  assert.equal(m.ok, false);
  assert.match(m.error, /shared with the service account as Viewer/);
  assert.equal(m.source, 'owner-connector'); // who fed the stored list
  assert.equal(m.last_attempt_source, 'service-account');
  assert.equal(m.last_ok, 't0');
  assert.equal(env.DIRECTORY.m.get(KV_DATA), dataBefore);
});

test('service account: the 20 % guard holds back a mass removal (not applied)', async () => {
  const env = { DIRECTORY: kv(), DIRECTORY_SA_KEY: await testSa(), DIRECTORY_SHEET_ID: 'sheet123' };
  await env.DIRECTORY.put(KV_DATA, JSON.stringify({ updated: 't0', people: merge([], parseRows([header, ...team(20)]).people, 't0').people }));
  await env.DIRECTORY.put('directory:meta', JSON.stringify({ source: 'owner-connector', ok: true, active: 20, last_ok: 't0' }));
  const dataBefore = env.DIRECTORY.m.get(KV_DATA);
  const m = await syncDirectory(env, { fetchFn: sheetFetch([header, ...team(10)]), now: 't1' });
  assert.equal(m.guard, true);
  assert.match(m.error, /Not applied: 10 of 20 people/);
  assert.equal(env.DIRECTORY.m.get(KV_DATA), dataBefore);
});

test('import script: refuses once the service account feeds the directory (exit 3); runs while it is failing', async () => {
  const { spawnSync } = await import('node:child_process');
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dir-'));
  fs.writeFileSync(path.join(dir, 'a.tsv'), ['First\tLast Name\tE-Mail\tTitle', 'Sam\tLee\tsam@overyondr.com\tT'].join('\n'));
  fs.writeFileSync(path.join(dir, 'sa.json'), JSON.stringify({ data: null, meta: { source: 'service-account', ok: true, source_since: 't1' } }));
  const r = spawnSync('node', ['scripts/import-directory.mjs', path.join(dir, 'a.tsv'), path.join(dir, 'sa.json')]);
  assert.equal(r.status, 3);
  assert.match(String(r.stderr), /Switch off the scheduled refresh task/);
  fs.writeFileSync(path.join(dir, 'fail.json'), JSON.stringify({ data: null, meta: { source: 'owner-connector', ok: false, last_attempt_source: 'service-account' } }));
  const ok = spawnSync('node', ['scripts/import-directory.mjs', path.join(dir, 'a.tsv'), path.join(dir, 'fail.json')]);
  assert.equal(ok.status, 0, String(ok.stderr));
  assert.equal(JSON.parse(JSON.parse(String(ok.stdout))[1].value).last_attempt_source, 'owner-connector');
});

// ---- Teams: optional "Team" / "Department" and "Manager" / "Manager E-Mail" columns.
const theader = ['First', 'Last Name', 'City', 'Phone #', 'E-Mail', 'Title', 'department', 'Manager E-Mail'];
const trow = (f, e, team, mgr = '') => [f, 'X', 'Somewhere', '555 - 0100', e, 'T', team, mgr];

test('teams: Team/Department and Manager columns are found case-insensitively; missing = -1', () => {
  assert.deepEqual(columns(theader), { first: 0, last: 1, email: 4, title: 5, team: 6, manager: 7, vertical: -1, region: -1 });
  assert.equal(columns(['First', 'E-Mail', 'TEAM']).team, 2);
  assert.equal(columns(['First', 'E-Mail', 'Manager']).manager, 2);
  assert.equal(columns(['First', 'E-Mail', 'Title']).team, -1);
});

test('teams: stored per person when the column exists; manager only as a work email; still no phone or city', () => {
  const { people } = parseRows([theader, trow('Sam', 'sam@overyondr.com', ' Design ', 'Pat@Overyondr.com'), trow('Pat', 'pat@overyondr.com', '', 'boss@gmail.com'), trow('Ana', 'ana@overyondr.com', 'Marketing', 'ana@overyondr.com')]);
  const by = Object.fromEntries(people.map((p) => [p.first, p]));
  assert.equal(by.Sam.team, 'Design');
  assert.equal(by.Sam.manager, 'pat@overyondr.com');
  assert.equal(by.Pat.team, '');
  assert.equal(by.Pat.manager, ''); // outside address dropped
  assert.equal(by.Ana.manager, ''); // own manager makes no sense
  assert.ok(!JSON.stringify(people).includes('555') && !JSON.stringify(people).includes('Somewhere'));
  // Without the columns: exactly the old record.
  assert.deepEqual(Object.keys(parseRows([header, row('Sam', 'Lee', 'sam@overyondr.com')]).people[0]).sort(), ['email', 'first', 'last', 'name', 'title']);
});

test('teams: a team change counts as changed; meta counts people with a team; /teams lists teams with counts', async () => {
  const sheet = (teamOf) => [theader, ...Array.from({ length: 12 }, (_, i) => trow(`P${i}`, `p${i}@overyondr.com`, teamOf(i)))];
  const before = merge([], parseRows(sheet(() => '')).people, 't0').people;
  const values = sheet((i) => (i < 5 ? 'Design' : i < 8 ? 'design' : i < 10 ? 'Marketing' : ''));
  const m = merge(before, parseRows(values).people, 't1');
  assert.equal(m.guard, undefined);
  assert.equal(m.changed.length, 10);
  const env = { DIRECTORY: kv(), DIRECTORY_SA_KEY: await testSa(), DIRECTORY_SHEET_ID: 'sheet123' };
  await env.DIRECTORY.put(KV_DATA, JSON.stringify({ updated: 't0', people: before }));
  const meta = await syncDirectory(env, { fetchFn: sheetFetch(values), now: 't1' });
  assert.equal(meta.ok, true);
  assert.equal(meta.with_team, 10);
  assert.equal(meta.teams, 2);
  const t = await teams(env);
  assert.deepEqual(t.teams, [{ name: 'Design', count: 8 }, { name: 'Marketing', count: 2 }]);
  assert.equal(t.without_team, 2);
  assert.equal((await activePeople(env)).people.find((p) => p.email === 'p0@overyondr.com').team, 'Design');
  assert.equal((await lookup(env, ['p0@overyondr.com']))[0].team, 'Design');
  // The column is removed again: teams disappear (no stale data), nobody is removed.
  const back = await syncDirectory(env, { fetchFn: sheetFetch([header, ...Array.from({ length: 12 }, (_, i) => row(`P${i}`, 'X', `p${i}@overyondr.com`, 'T'))]), now: 't2' });
  assert.equal(back.ok, true);
  assert.equal(back.with_team, 0);
  assert.equal((await teams(env)).teams.length, 0);
});

test('API: /api/people/teams needs a session like every directory endpoint', async () => {
  const worker = (await import('../src/index.js')).default;
  const r = await worker.fetch(new Request('https://auth.overyondrdev.com/api/people/teams'), { DIRECTORY: kv(), SITE_DOMAIN: 'overyondrdev.com' }, { waitUntil() {} });
  assert.equal(r.status, 401);
});

test('picker: shows title and team, filters by data-people-team, ignores the filter while nobody has a team', async () => {
  const vm = await import('node:vm');
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/people-picker.client.js', import.meta.url), 'utf8');
  const run = (list) => {
    const store = { 'yondr-people-cache-v2': JSON.stringify({ at: Date.now(), people: list }) };
    const storage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
    const document = { readyState: 'complete', adoptedStyleSheets: [], documentElement: {}, querySelectorAll: () => [], head: { appendChild() {} } };
    const window = {};
    vm.runInNewContext(src, { window, document, sessionStorage: storage, localStorage: storage, CSSStyleSheet: class { replaceSync() {} }, MutationObserver: class { observe() {} }, fetch: async () => { throw new Error('no network'); }, Promise, JSON, Date, Event: class {}, CustomEvent: class {} });
    return window.YondrPeople;
  };
  const list = [
    { name: 'Sam Lee', email: 'sam@overyondr.com', title: 'Designer', team: 'Design', manager: '' },
    { name: 'Sara Kim', email: 'sara@overyondr.com', title: 'Marketing Manager', team: 'Marketing', manager: '' },
  ];
  const P = run(list);
  const emails = (r) => JSON.parse(JSON.stringify(r.map((p) => p.email)));
  assert.deepEqual(emails(await P.search('sa')).sort(), ['sam@overyondr.com', 'sara@overyondr.com']);
  assert.deepEqual(emails(await P.search('sa', 'design')), ['sam@overyondr.com']);
  assert.deepEqual((await P.search('sa', 'Marketing, Design')).length, 2);
  assert.deepEqual(emails(await P.search('mark')), ['sara@overyondr.com']); // team/title words match
  const none = run(list.map((p) => ({ ...p, team: '' })));
  assert.equal((await none.search('sa', 'Design')).length, 2); // no teams in the directory yet: filter ignored
  assert.equal(P.version, 1);
});

// ---- Vertical and sales region: optional "Vertical" and "Region" / "Sales Region" columns (Marketing Requests profiles).
test('vertical and region: found by header, stored only when the columns exist, given out as "" until then', async () => {
  const vheader = ['First', 'Last Name', 'City', 'State', 'Country', 'E-Mail', 'Title', 'Team', 'Vertical', 'Sales Region'];
  assert.deepEqual(columns(vheader), { first: 0, last: 1, email: 5, title: 6, team: 7, manager: -1, vertical: 8, region: 9 });
  assert.equal(columns(['First', 'E-Mail', 'REGION']).region, 2);
  assert.equal(columns(['First', 'E-Mail', 'State', 'Country']).region, -1); // a location is never a region
  const values = [vheader, ['Sam', 'Lee', 'Somewhere', 'CA', 'USA', 'sam@overyondr.com', 'Account Executive', 'Sales', ' Education ', 'West'], ['Pat', 'Kim', 'Elsewhere', 'NY', 'USA', 'pat@overyondr.com', 'Analyst', 'Finance', '', '']];
  const { people } = parseRows(values);
  const by = Object.fromEntries(people.map((p) => [p.first, p]));
  assert.equal(by.Sam.vertical, 'Education');
  assert.equal(by.Sam.region, 'West');
  assert.equal(by.Pat.vertical, '');
  assert.ok(!JSON.stringify(people).includes('Somewhere') && !JSON.stringify(people).includes('"CA"'));
  // Without the columns, the stored record is exactly as before.
  assert.deepEqual(Object.keys(parseRows([header, row('Sam', 'Lee', 'sam@overyondr.com')]).people[0]).sort(), ['email', 'first', 'last', 'name', 'title']);
  // A vertical change counts as a change, and the API gives both fields.
  const before = merge([], parseRows([vheader, values[1]]).people, 't0').people;
  const moved = [...values[1]];
  moved[8] = 'Commercial';
  assert.equal(merge(before, parseRows([vheader, moved]).people, 't1').changed.length, 1);
  const env = { DIRECTORY: kv() };
  await env.DIRECTORY.put(KV_DATA, JSON.stringify({ updated: 't0', people: before }));
  const [card] = await lookup(env, ['sam@overyondr.com']);
  assert.equal(card.vertical, 'Education');
  assert.equal(card.region, 'West');
  const old = merge([], parseRows([header, row('Ana', 'Ruiz', 'ana@overyondr.com')]).people, 't0').people;
  await env.DIRECTORY.put(KV_DATA, JSON.stringify({ updated: 't0', people: old }));
  const [plain] = (await activePeople(env)).people;
  assert.deepEqual([plain.vertical, plain.region], ['', '']);
});
