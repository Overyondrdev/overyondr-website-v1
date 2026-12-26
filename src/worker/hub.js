// The hub behind the Yondr home (overyondrdev.com; handbook 02 "Hub API", PLATFORM.md "Hub API"). One place that asks
// every portal what needs the signed-in person, as that person, and merges the answers.
//
//   GET /api/hub/me        who you are, the apps you can use (with counts), platform status, simple or full home
//   GET /api/hub/inbox     the merged "needs you" (one thing at a time), the flow (stages), your week, upcoming dates
//   GET /api/hub/search?q= portals' results + people + Dev Portal pages, merged (Cmd/Ctrl+K)
//
// How a portal is asked: over a service binding to its named entrypoint `Hub` (wrangler.jsonc, HUB_*), which is
// reachable only through such a binding (never from the internet). We forward the person's own `yondr_session` cookie
// and nothing else, so each portal answers only what that person may open there (handbook 02). Each call has a 1.5 s
// timeout; a slow or failing portal drops out quietly (listed in `partial`) and the rest of the page works. Summaries
// are cached for 30 s per person (in this isolate's memory: a Worker isolate is reused for many requests, so this saves
// the fan-out on reloads and between /me and /inbox; nothing is stored anywhere else).
//
// Other sources: Yondr Ops' public status (GET /api/status/public, any signed-in staff; OPS binding) and the people
// directory (yondr-auth GET /api/people; AUTH binding) for your name and the people in search. Both cached 60 s.
//
// Pure helpers (merge, order, flow) are exported for test/hub.test.mjs, which runs everything with fake bindings.
import { readCookie, SESSION_COOKIE } from './yondr-session.js';
import upcomingFile from '../data/upcoming.json' with { type: 'json' };

export const TIMEOUT_MS = 1500;
export const CACHE_MS = 30_000;
const SHARED_MS = 60_000;
const CACHE_MAX = 500;

/**
 * The portals the hub asks, in sidebar order. `binding`: the service binding (to the portal's `Hub` entrypoint).
 * `show`: when the app appears in your sidebar ('always', or 'role' = only with a role there or something for you).
 * Icon names are keys of scripts/shared/yondr-icons.js (one icon map for every tool).
 */
export const PORTALS = [
  { id: 'requests', label: 'Requests', binding: 'HUB_REQUESTS', host: 'requests.overyondrdev.com', url: 'https://requests.overyondrdev.com/', icon: 'requests', group: 'apps', show: 'always' },
  { id: 'tasks', label: 'Tasks', binding: 'HUB_TASKS', host: 'tasks.overyondrdev.com', url: 'https://tasks.overyondrdev.com/', icon: 'tasks', group: 'apps', show: 'role' },
  { id: 'assets', label: 'Asset Library', binding: 'HUB_ASSETS', host: 'assets.overyondrdev.com', url: 'https://assets.overyondrdev.com/', icon: 'library', group: 'apps', show: 'always' },
  { id: 'ads', label: 'Ad Library', binding: 'HUB_ADS', host: 'ads.overyondrdev.com', url: 'https://ads.overyondrdev.com/', icon: 'ads', group: 'apps', show: 'role', roles: ['editor', 'admin'] },
  { id: 'website', label: 'Website review', url: '/website', icon: 'website', group: 'apps', show: 'always' },
  { id: 'builder', label: 'Deck Builder', url: 'https://builder.overyondrdev.com/', icon: 'builder', group: 'apps', show: 'always' },
  { id: 'feedback', label: 'Feedback', binding: 'HUB_FEEDBACK', host: 'feedback.overyondrdev.com', url: 'https://feedback.overyondrdev.com/admin', icon: 'feedback', group: 'apps', show: 'role' },
  { id: 'schedule', label: 'Brand Schedule', binding: 'HUB_SCHEDULE', host: 'schedule.overyondrdev.com', url: 'https://schedule.overyondrdev.com/', icon: 'schedule', group: 'more', show: 'role' },
  { id: 'cards', label: 'Christmas cards', url: 'https://cards.overyondrdev.com/', icon: 'cards', group: 'more', show: 'always' },
  { id: 'status', label: 'Platform status', url: 'https://ops.overyondrdev.com/status', icon: 'status', group: 'more', show: 'always' },
  // Yondr Ops for the owner only (owner, 26 Dec 2026: "just me"): Ops has no hub binding, so the role comes from the
  // feedback tool (the one admin list Ops uses); only its owner role shows it. Ops itself still checks who may enter.
  { id: 'ops', label: 'Yondr Ops', url: 'https://ops.overyondrdev.com/', icon: 'ops', group: 'more', show: 'role', roleFrom: 'feedback', roles: ['owner'] },
];
const ASKED = PORTALS.filter((p) => p.binding);
const LABEL = Object.fromEntries(PORTALS.map((p) => [p.id, p.label]));

// Dev Portal pages for search (no binding needed).
const PAGES = [
  { type: 'page', id: 'home', title: 'Home', subtitle: 'Dev Portal', url: '/' },
  { type: 'page', id: 'website', title: 'Website review', subtitle: 'Dev Portal · V1 and V2 side by side', url: '/website' },
  { type: 'page', id: 'status', title: 'Platform status', subtitle: 'Yondr Ops', url: 'https://ops.overyondrdev.com/status' },
  { type: 'page', id: 'new-request', title: 'New request', subtitle: 'Requests · ask the marketing team', url: 'https://requests.overyondrdev.com/new' },
  { type: 'page', id: 'cards', title: 'Christmas cards', subtitle: 'Add card recipients', url: 'https://cards.overyondrdev.com/' },
  { type: 'page', id: 'new-deck', title: 'New deck', subtitle: 'Deck Builder · a branded pitch deck for your audience', url: 'https://builder.overyondrdev.com/new' },
];

// ------------------------------------------------------------------ calling the portals

/** A Request for a portal's hub path, carrying ONLY the person's yondr_session. Pure. */
export function portalRequest(portal, path, token) {
  const headers = { accept: 'application/json', 'user-agent': 'yondr-hub' };
  if (token) headers.cookie = `${SESSION_COOKIE}=${token}`;
  return new Request(`https://${portal.host}${path}`, { headers });
}

/** One call with a timeout. Resolves { ok, status, body } or { ok: false, error }; never throws. */
export async function ask(env, portal, path, token, ms = TIMEOUT_MS) {
  const svc = env[portal.binding];
  if (!svc || typeof svc.fetch !== 'function') return { ok: false, error: 'no binding' };
  let timer;
  try {
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms); });
    const res = await Promise.race([svc.fetch(portalRequest(portal, path, token)), timeout]);
    if (!res.ok) return { ok: false, status: res.status, error: `status ${res.status}` };
    const body = await Promise.race([res.json(), timeout]);
    return body && typeof body === 'object' ? { ok: true, status: res.status, body } : { ok: false, error: 'bad body' };
  } catch (e) {
    return { ok: false, error: (e && e.message) || 'failed' };
  } finally {
    clearTimeout(timer);
  }
}

// Per-person cache of the fan-out (this isolate only), and the shared answers (status, directory).
const cache = new Map();
const shared = new Map();
export function resetHubCache() { cache.clear(); shared.clear(); }
function remember(map, key, value, ms) {
  if (map.size >= CACHE_MAX) map.delete(map.keys().next().value);
  map.set(key, { value, until: Date.now() + ms });
  return value;
}
const recall = (map, key) => { const hit = map.get(key); if (hit && hit.until > Date.now()) return hit.value; if (hit) map.delete(key); return undefined; };

/** A valid IANA time zone, else UTC. Pure. */
export function zone(tz) {
  const t = String(tz || '').slice(0, 64);
  if (!t) return 'UTC';
  try { new Intl.DateTimeFormat('en-US', { timeZone: t }); return t; } catch { return 'UTC'; }
}

/** Every portal's summary for this person: { summaries: { id: body }, partial: [id] }. Cached 30 s per person + zone. */
export async function summaries(env, request, email, tz = 'UTC') {
  const key = `${email}|${tz}`;
  const hit = recall(cache, key);
  if (hit) return hit;
  const token = readCookie(request, SESSION_COOKIE);
  const qs = tz && tz !== 'UTC' ? `?tz=${encodeURIComponent(tz)}` : '';
  const answers = await Promise.all(ASKED.map((p) => ask(env, p, `/api/hub/summary${p.id === 'tasks' ? qs : ''}`, token)));
  const out = { summaries: {}, partial: [] };
  ASKED.forEach((p, i) => { if (answers[i].ok) out.summaries[p.id] = answers[i].body; else out.partial.push(p.id); });
  // Only a complete answer is kept for 30 s; with a portal missing, ask again next time (it may be back).
  return out.partial.length ? out : remember(cache, key, out, CACHE_MS);
}

async function sharedAsk(env, key, binding, host, path, request) {
  const hit = recall(shared, key);
  if (hit !== undefined) return hit;
  const r = await ask(env, { binding, host }, path, readCookie(request, SESSION_COOKIE));
  return r.ok ? remember(shared, key, r.body, SHARED_MS) : null;
}
const opsStatus = (env, request) => sharedAsk(env, 'status', 'OPS', 'ops.overyondrdev.com', '/api/status/public', request);
const directory = (env, request) => sharedAsk(env, 'people', 'AUTH', 'auth.overyondrdev.com', '/api/people', request);

// ------------------------------------------------------------------ pure shaping

/** "chad.smith@…" → "Chad Smith". Pure. */
export function nameFromEmail(email) {
  return String(email || '').split('@')[0].split(/[._-]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

/** The apps in your sidebar, with counts. Pure. */
export function appsFor(sums, partial = []) {
  return PORTALS.filter((p) => {
    if (p.show === 'always') return true;
    const s = sums[p.roleFrom || p.id];
    if (!s) return false;
    if (p.roleFrom) return (p.roles || []).includes(s.role); // a role borrowed from another portal: no counts of its own
    const n = (s.counts && s.counts.needs_you) || 0;
    if (p.roles) return p.roles.includes(s.role) || n > 0;
    return !!s.role || n > 0;
  }).map((p) => {
    const s = p.roleFrom ? null : sums[p.id];
    const n = s ? (s.counts && s.counts.needs_you) || 0 : 0;
    return { id: p.id, label: p.label, url: p.url, icon: p.icon, group: p.group, role: s ? s.role || null : null, count: n,
      countLabel: n ? `${n} need${n === 1 ? 's' : ''} you` : '', unavailable: partial.includes(p.id) };
  });
}

/** A simpler home for people who only ask for work (no Tasks, not an Ads editor, a requester in Requests). Pure. */
export function isSimple(sums) {
  const req = sums.requests;
  const tasks = sums.tasks && sums.tasks.role;
  const ads = sums.ads && ['editor', 'admin'].includes(sums.ads.role);
  const fb = sums.feedback && sums.feedback.role;
  return !tasks && !ads && !fb && (!req || req.role === 'requester');
}

const KIND_RANK = { approval: 0, final_review: 0, release_check: 1, decision: 1, round: 2, asset_review: 2, ads_review: 2, asset_round: 2, question: 3, returned: 3,
  task_due: 4, inbox: 4, assigned: 5, library_request: 6, mention: 6, feedback_assigned: 7 };
const STAGE_OF_KIND = { approval: 'approval', final_review: 'approval', release_check: 'approval', round: 'review', asset_review: 'review', ads_review: 'review',
  asset_round: 'review', mention: 'review', task_due: 'tasks', inbox: 'tasks', question: 'request', returned: 'request', library_request: 'request' };
export const STAGES = ['request', 'approval', 'tasks', 'review', 'library'];

/** Only https links to Yondr hosts, or root-relative ones; anything else becomes the portal's home. Pure. */
export function safeUrl(u, fallback) {
  const s = String(u || '');
  if (/^\/(?!\/)/.test(s)) return s;
  try {
    const x = new URL(s);
    return x.protocol === 'https:' && (x.hostname === 'overyondrdev.com' || x.hostname.endsWith('.overyondrdev.com')) ? x.href : fallback;
  } catch { return fallback; }
}

/** One portal item in the hub's shape (portal, source label, stage; links checked). Pure. */
export function shapeItem(portalId, it, today) {
  const portal = PORTALS.find((p) => p.id === portalId) || { url: '/', label: portalId };
  const stage = STAGES.includes(it.stage) || it.stage === 'off' ? it.stage : STAGE_OF_KIND[it.kind] || 'off';
  const due = typeof it.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.due) ? it.due : null;
  return {
    key: `${portalId}:${it.id}`, portal: portalId, source: LABEL[portalId] || portalId, id: String(it.id ?? ''), kind: String(it.kind || 'item'),
    title: String(it.title || 'Untitled').slice(0, 200), label: String(it.label || '').slice(0, 160), url: safeUrl(it.url, portal.url), stage,
    action: String(it.action || 'Open').slice(0, 24), at: it.at || null, due, from: it.from || null, late: !!(it.late || (due && today && due < today)),
  };
}

/**
 * Everything that needs you, merged and in the order to do it: late first, then due today, then by kind (approvals,
 * then reviews, questions, tasks…), then oldest first. The same thing in two portals (same link) shows once. Pure.
 */
export function mergeNeeds(sums, today) {
  const all = [];
  const seen = new Set();
  for (const [pid, s] of Object.entries(sums)) for (const it of (s && s.needs_you) || []) {
    const x = shapeItem(pid, it, today);
    if (seen.has(x.url + '|' + x.title)) continue;
    seen.add(x.url + '|' + x.title);
    all.push(x);
  }
  const bucket = (x) => (x.late ? 0 : x.due && today && x.due === today ? 1 : 2);
  return all.sort((a, b) => bucket(a) - bucket(b) || (KIND_RANK[a.kind] ?? 9) - (KIND_RANK[b.kind] ?? 9)
    || String(a.due || '9999').localeCompare(String(b.due || '9999')) || String(a.at || '').localeCompare(String(b.at || '')));
}

/** The flow for the bottom sheet: each stage's items (what needs you first), and what is off the path. Pure. */
export function flowFor(sums, needs, today) {
  const stages = Object.fromEntries(STAGES.map((s) => [s, []]));
  const off = [];
  const seen = new Set();
  const add = (x, you) => {
    if (seen.has(x.url + '|' + x.title)) return;
    seen.add(x.url + '|' + x.title);
    const item = { ...x, you };
    if (stages[x.stage]) stages[x.stage].push(item); else off.push(item);
  };
  for (const x of needs) add(x, true);
  for (const [pid, s] of Object.entries(sums)) for (const list of [s && s.mine, s && s.recent]) for (const it of list || []) add(shapeItem(pid, it, today), false);
  for (const s of STAGES) stages[s] = stages[s].slice(0, 6);
  return { stages: STAGES.map((id) => ({ id, items: stages[id], you: stages[id].filter((x) => x.you).length })), off: off.slice(0, 6) };
}

/** Upcoming dates: the Brand Schedule's key dates for its members, else the owner-edited list (src/data/upcoming.json). */
export function upcomingFor(sums, today, file = upcomingFile) {
  const sched = sums.schedule;
  if (sched && sched.role && Array.isArray(sched.key_dates) && sched.key_dates.length)
    return { source: 'schedule', items: sched.key_dates.slice(0, 6).map((d) => ({ title: String(d.title), date: d.date, end: d.end || null, url: safeUrl(d.url, 'https://schedule.overyondrdev.com/') })) };
  const items = ((file && file.items) || []).filter((d) => d && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && (d.end || d.date) >= today)
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6).map((d) => ({ title: String(d.title), date: d.date, end: d.end || null, url: d.url ? safeUrl(d.url, null) : null }));
  return { source: 'list', items };
}

const todayIn = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

// ------------------------------------------------------------------ the three endpoints

export async function hubMe(env, request, email, tz) {
  const [{ summaries: sums, partial }, status, people] = await Promise.all([summaries(env, request, email, tz), opsStatus(env, request), directory(env, request)]);
  const person = people && Array.isArray(people.people) ? people.people.find((p) => p.email === email) : null;
  const name = (person && person.name) || nameFromEmail(email);
  const apps = appsFor(sums, partial);
  const needs = mergeNeeds(sums, todayIn(tz));
  return {
    email, name, first: name.split(' ')[0], title: (person && person.title) || null, photo: (person && person.photo) || null,
    simple: isSimple(sums), apps, needs_you: needs.length, partial,
    roles: Object.fromEntries(Object.entries(sums).map(([k, s]) => [k, (s && s.role) || null])),
    status: status ? { all_up: !!status.all_up, incidents: (status.incidents || []).filter((i) => i.open).map((i) => String(i.text)).slice(0, 3), updated_at: status.updated_at || null } : null,
  };
}

/** Names for the people items come from (the directory), so the page says "from Jo Patel". Pure. */
export function withNames(items, people) {
  const by = new Map(((people && people.people) || []).map((p) => [p.email, p.name]));
  return items.map((x) => (x.from ? { ...x, from_name: by.get(String(x.from).toLowerCase()) || nameFromEmail(x.from) } : x));
}

export async function hubInbox(env, request, email, tz) {
  const [{ summaries: sums, partial }, people] = await Promise.all([summaries(env, request, email, tz), directory(env, request)]);
  const today = todayIn(tz);
  const needs = withNames(mergeNeeds(sums, today), people);
  const flow = flowFor(sums, needs, today);
  const t = sums.tasks;
  const total = flow.stages.reduce((n, s) => n + s.items.length, 0) + flow.off.length;
  return {
    today, needs_you: needs, flow, total, partial,
    week: t && Array.isArray(t.week) ? t.week.map((d) => ({ date: d.date, items: (d.items || []).map((it) => shapeItem('tasks', it, today)) })) : null,
    upcoming: upcomingFor(sums, today),
    pulse: t && t.pulse ? t.pulse : null,
  };
}

/** People from the directory whose name, email, title or team match. Pure. */
export function matchPeople(people, q, max = 4) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return (people || []).filter((p) => { const h = [p.name, p.email, p.title, p.team].filter(Boolean).join(' ').toLowerCase(); return words.every((w) => h.includes(w)); })
    .slice(0, max).map((p) => ({ type: 'person', id: p.email, title: p.name || p.email, subtitle: [p.title, p.team].filter(Boolean).join(' · ') || p.email, url: `mailto:${p.email}`, email: p.email }));
}

export async function hubSearch(env, request, email, q) {
  const text = String(q || '').trim().slice(0, 100);
  if (text.length < 2) return { q: text, groups: [], partial: [] };
  const token = readCookie(request, SESSION_COOKIE);
  const path = `/api/hub/search?q=${encodeURIComponent(text)}`;
  const [answers, people] = await Promise.all([Promise.all(ASKED.map((p) => ask(env, p, path, token))), directory(env, request)]);
  const groups = [];
  const partial = [];
  const lc = text.toLowerCase();
  const pages = PAGES.filter((p) => p.title.toLowerCase().includes(lc) || p.subtitle.toLowerCase().includes(lc));
  if (pages.length) groups.push({ id: 'pages', label: 'Go to', results: pages });
  ASKED.forEach((p, i) => {
    const a = answers[i];
    if (!a.ok) { partial.push(p.id); return; }
    const results = (a.body.results || []).slice(0, 8).map((r) => ({ type: String(r.type || 'item'), id: String(r.id ?? ''), title: String(r.title || '').slice(0, 200),
      subtitle: String(r.subtitle || '').slice(0, 160), url: safeUrl(r.url, p.url) }));
    if (results.length) groups.push({ id: p.id, label: p.label, results });
  });
  const ppl = matchPeople(people && people.people, text);
  if (ppl.length) groups.push({ id: 'people', label: 'People', results: ppl });
  return { q: text, groups, partial };
}

// ------------------------------------------------------------------ routing and CORS

/** Credentialed CORS for https://*.overyondrdev.com (the feedback tool's rule), so every portal's Cmd+K can ask. Pure. */
export function corsFor(origin) {
  if (!origin || !/^https:\/\/([a-z0-9-]+\.)*overyondrdev\.com$/.test(origin)) return {};
  return { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true', vary: 'Origin' };
}
const reply = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', ...extra } });

export const HUB_PATHS = new Set(['/api/hub/me', '/api/hub/inbox', '/api/hub/search']);

/** Preflight (before the sign-in check: a preflight carries no cookie). */
export function hubPreflight(request) {
  const cors = corsFor(request.headers.get('origin'));
  if (!cors['access-control-allow-origin']) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET', 'access-control-allow-headers': 'accept', 'access-control-max-age': '600' } });
}

/** GET /api/hub/* for a signed-in person (index.js has already checked the sign-in). */
export async function hubRoute(request, env, email) {
  const url = new URL(request.url);
  const cors = corsFor(request.headers.get('origin'));
  if (request.method !== 'GET') return reply({ error: 'Method not allowed' }, 405, cors);
  const tz = zone(url.searchParams.get('tz'));
  const who = String(email).toLowerCase();
  try {
    if (url.pathname === '/api/hub/me') return reply(await hubMe(env, request, who, tz), 200, cors);
    if (url.pathname === '/api/hub/inbox') return reply(await hubInbox(env, request, who, tz), 200, cors);
    if (url.pathname === '/api/hub/search') return reply(await hubSearch(env, request, who, url.searchParams.get('q')), 200, cors);
  } catch (e) {
    console.error('hub failed', url.pathname, e && e.stack);
    return reply({ error: 'Something went wrong. Please try again.' }, 500, cors);
  }
  return reply({ error: 'Not found' }, 404, cors);
}
