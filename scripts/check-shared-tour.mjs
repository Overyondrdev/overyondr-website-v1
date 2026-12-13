// Checks the canonical tour every portal copies unchanged (handbook 13 "Tours"): scripts/shared/yondr-tour.js and
// yondr-tour.css. Runs in `npm run build` (postbuild). Static rules (CSP-clean, no dependencies, never Lichen for the
// spotlight, reduced motion, phone bottom card) plus behaviour tests of the pure parts in Node: which steps a person
// gets on a first visit, after a version bump (the mini tour), with roles, and where the card goes.
import { readFileSync } from 'node:fs';

const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); };
const read = (f) => readFileSync(new URL(`./shared/${f}`, import.meta.url), 'utf8');
const js = read('yondr-tour.js');
const css = read('yondr-tour.css');
for (const [f, src] of [['yondr-tour.js', js], ['yondr-tour.css', css]])
  check(src.includes(`Source of truth: overyondr-website-v1/scripts/shared/${f}`), `${f}: keep the "Source of truth" line (the copies are compared byte for byte)`);

// ---------------------------------------------------------------- the script: CSP-clean, nothing loaded
check(!/\beval\(|new Function|document\.write|setAttribute\(\s*['"]style|\sstyle=|\bon(click|load|error|keydown)=/i.test(js), 'yondr-tour.js: CSP-clean (no eval, style attributes or inline handlers)');
for (const m of js.matchAll(/\.style\.(\w+)/g)) check(m[1] === 'setProperty', `yondr-tour.js: only CSS custom properties through style.setProperty (found .style.${m[1]})`);
for (const m of js.matchAll(/style\.setProperty\(\s*([^,]+),/g)) check(/^k$|^'--yt-/.test(m[1].trim()), `yondr-tour.js: style.setProperty only for --yt-* properties (${m[1]})`);
check(!/^\s*import\s|\brequire\(|\bimport\(/m.test(js), 'yondr-tour.js: no dependencies');
check(!/https?:\/\//.test(js.replace(/^\s*\/\/.*$/gm, '')), 'yondr-tour.js: no outside hosts');
check(/aria-live="polite"/.test(js) && /role="dialog"/.test(js) && /aria-modal="true"/.test(js), 'yondr-tour.js: the card is a labelled dialog with a polite live region');
check(/'Escape'/.test(js) && /'Tab'/.test(js), 'yondr-tour.js: Escape closes and Tab stays in the card');
check(/credentials: 'same-origin'/.test(js), 'yondr-tour.js: the tour API is same-origin with the session cookie');

// ---------------------------------------------------------------- the stylesheet
const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
check(!/@import|url\(/i.test(body) && !/https?:\/\//i.test(body), 'yondr-tour.css: loads nothing');
check(!/#DAFF6B|#E6FF99|--y-lichen|--y-select|lichen/i.test(body), 'yondr-tour.css: never Lichen (owner, 13 Dec 2026: not for the highlight)');
const ring = (body.match(/\.yt-ring \{[^}]*\}/) || [''])[0];
check(/box-shadow: 0 0 0 2px var\(--yt-line\)/.test(ring) && /200vmax var\(--yt-dim\)/.test(ring), 'yondr-tour.css: the spotlight is a 2 px outline with the page dimmed outside');
check(/--yt-line: light-dark\(#1C300B,/.test(body), 'yondr-tour.css: the outline is Dark Green in light mode');
check(/@media \(prefers-reduced-motion: no-preference\)/.test(body) && !/transition/.test(body.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/, '')), 'yondr-tour.css: movement only under prefers-reduced-motion: no-preference');
check(/@media \(max-width: 720px\) \{[^@]*\.yt-card \{[^}]*bottom:/.test(body), 'yondr-tour.css: a bottom card at 720 px and below');
for (const m of body.matchAll(/font(?:-weight)?:\s*(\d{3})\b/g)) check(['400', '600'].includes(m[1]), `yondr-tour.css: font weight ${m[1]} (only 400 and 600)`);

// ---------------------------------------------------------------- behaviour (pure parts)
delete globalThis.YondrTour;
await import(new URL('./shared/yondr-tour.js', import.meta.url));
const T = globalThis.YondrTour;
check(T && typeof T.create === 'function', 'yondr-tour.js must set globalThis.YondrTour');
const eq = (got, want, what) => check(JSON.stringify(got) === JSON.stringify(want), `${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
const ids = (p) => p.steps.map((s) => s.id);

const steps = [
  { id: 'a', target: '#a', title: 'A', body: 'a', since: 1 },
  { id: 'b', target: '#b', title: 'B', body: 'b', since: 1, roles: ['admin'] },
  { id: 'c', target: '#c', title: 'C', body: 'c', since: 2, major: true },
  { id: 'd', target: '#d', title: 'D', body: 'd', since: 3, major: false },
  { id: 'e', target: '#e', title: 'E', body: 'e', since: 3, major: false, roles: ['Editor'] },
];
eq(T.validate({ id: 'assets', version: 3, steps }), [], 'a good config has no problems');
check(T.validate({ id: 'Assets!', version: 0, steps: [] }).length >= 3, 'validate: bad id, version and no steps');
check(T.validate({ id: 'x', version: 1, steps: [{ id: 'a', title: 'A', body: 'a', since: 2 }] }).some((p) => /above the tour version/.test(p)), 'validate: a step newer than the tour');
check(T.validate({ id: 'x', version: 1, steps: [{ id: 'a', title: 'A', body: 'a' }, { id: 'a', title: 'A', body: 'a' }] }).some((p) => /twice/.test(p)), 'validate: duplicate step ids');
let threw = false; try { T.create({ id: 'x', version: 1, steps: [] }); } catch { threw = true; }
check(threw, 'create() refuses a bad config');

const p1 = T.plan(steps, { seen: null, version: 3, roles: ['viewer'] });
eq([p1.kind, ids(p1)], ['full', ['a', 'c']], 'first visit: the full tour, major steps for my roles only');
eq(ids(T.plan(steps, { seen: null, version: 3, roles: ['ADMIN'] })), ['a', 'b', 'c'], 'first visit as an admin: role steps included (any case)');
eq(T.plan(steps, { seen: 3, version: 3 }).kind, null, 'seen this version: nothing');
eq(T.plan(steps, { seen: 5, version: 3 }).kind, null, 'seen a later version (rolled back): nothing');
const p2 = T.plan(steps, { seen: 1, version: 3, roles: [] });
eq([p2.kind, ids(p2)], ['mini', ['c', 'd']], 'after a bump: a mini tour of the new steps only (major and minor)');
eq(ids(T.plan(steps, { seen: 2, version: 3, roles: ['editor'] })), ['d', 'e'], 'mini tour with roles');
const p3 = T.plan([{ id: 'a', title: 'A', body: 'a', since: 1 }, { id: 'z', title: 'Z', body: 'z', since: 2, roles: ['admin'] }], { seen: 1, version: 2, roles: ['viewer'] });
eq([p3.kind, p3.record], [null, 2], 'nothing new for my roles: nothing shown, the version is recorded');
eq(ids(T.plan(steps, { seen: 3, version: 3, mode: 'full' })), ['a', 'c'], 'the Tour button: always the full tour');
eq(T.plan([{ id: 'x', title: 'X', body: 'x', roles: ['admin'] }], { seen: null, version: 1, roles: [] }), { kind: null, steps: [], record: 1 }, 'no steps for me at all: recorded, nothing shown');
eq(T.plan(steps, { seen: '2', version: 3 }).kind, 'full', 'a malformed seen value counts as never seen');

const view = { w: 1280, h: 800 }, card = { w: 320, h: 160 };
eq(T.place({ top: 100, bottom: 140, left: 10, right: 250 }, card, view).side, 'right', 'card: right of a sidebar item');
eq(T.place({ top: 100, bottom: 300, left: 0, right: 1100 }, card, view).side, 'below', 'card: below a wide target');
eq(T.place({ top: 500, bottom: 760, left: 0, right: 1100 }, card, view).side, 'above', 'card: above a wide target at the bottom');
const huge = T.place({ top: 0, bottom: 800, left: 0, right: 1280 }, card, view);
check(huge.x >= 16 && huge.y >= 16 && huge.x + 320 <= 1264 && huge.y + 160 <= 784, 'card: always inside the window');
eq(T.place(null, card, view), { x: 480, y: 320, side: 'none' }, 'card: centred without a target');
const r = T.place({ top: 790, bottom: 799, left: 1200, right: 1270 }, card, view);
check(r.y + 160 <= 784, 'card: a target at the very bottom keeps the card inside');
check(T.personKey('Sam@overyondr.com') === T.personKey('sam@overyondr.com ') && !T.personKey('sam@overyondr.com').includes('sam'), 'personKey: one per person, not the email');

// The controller against a stand-in API: GET once, a failed GET falls back to localStorage, POST carries the CSRF header.
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
const calls = [];
const fakeOk = async (url, init = {}) => { calls.push({ url, init }); return init.method === 'POST' ? Response.json({ ok: true }) : Response.json({ seen_version: 2 }); };
const t1 = T.create({ id: 'assets', version: 3, steps, user: 'sam@overyondr.com', headers: { 'X-Yondr-Assets': '1' }, fetchFn: fakeOk });
eq(await t1.load(), 2, 'load(): the server answer');
eq(calls[0].url, '/api/tour?tour=assets', 'load(): GET /api/tour?tour=<id>');
const fakeDown = async () => { throw new Error('offline'); };
const t2 = T.create({ id: 'assets', version: 3, steps, user: 'sam@overyondr.com', fetchFn: fakeDown });
eq(await t2.load(), 2, 'load() offline: the local copy');
const t3 = T.create({ id: 'assets', version: 3, steps, user: 'new@overyondr.com', fetchFn: fakeDown });
eq(await t3.load(), null, 'load() offline, nothing local: never seen');
const t4 = T.create({ id: 'assets', version: 3, steps: [{ id: 'x', title: 'X', body: 'x', roles: ['admin'] }], user: 'pat@overyondr.com', headers: { 'X-Yondr-Assets': '1' }, fetchFn: fakeOk });
calls.length = 0;
await t4.auto();
const post = calls.find((c) => c.init.method === 'POST');
check(post && post.init.headers['X-Yondr-Assets'] === '1' && JSON.parse(post.init.body).seen_version === 3 && JSON.parse(post.init.body).tour === 'assets',
  'auto() with nothing to show records the version with a POST carrying the CSRF header');

if (problems.length) {
  console.error('Tour (scripts/shared/yondr-tour.*):\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('OK: tour, yondr-tour.js and yondr-tour.css');
