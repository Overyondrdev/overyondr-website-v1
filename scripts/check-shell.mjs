// Browser check of the kit's sidebar (scripts/shared/yondr-shell.js + yondr-ui.css; owner, 13 Dec 2026, handbook 13
// "The sidebar"): the rail by default; hover intent (a quick pass never opens it; resting PEEK_DELAY does); the peek
// floats over the page with no layout shift; it closes after the grace period, on Escape and when focus leaves;
// keyboard focus opens it; never during a drag or while a dialog is open; the pin docks it, survives a reload, is
// applied before first paint and "[" toggles it; data-sidebar="rail" and < 1024 px stay the rail; the phone drawer is
// unchanged. Also the tour (yondr-tour.js) on the same page: first visit, Skip, missing target, mini tour, phone card.
//
//   npm run check:shell      (a global Playwright, like check:layout; not in CI)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try { return req('playwright'); } catch {}
  try { return req(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright')); } catch {}
  return null;
}
const pw = loadPlaywright();
if (!pw) { console.log('shell check skipped: no global Playwright'); process.exit(0); }

const shared = (f) => readFileSync(new URL(`./shared/${f}`, import.meta.url), 'utf8');
const PAGE = (attrs = '') => `<!doctype html><html lang="en" data-theme="light" ${attrs}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/yondr-ui.css"><link rel="stylesheet" href="/yondr-tour.css">
<script src="/yondr-shell.js" defer></script><script src="/yondr-tour.js" defer></script><script src="/app.js" defer></script></head>
<body class="y-app"><div class="y-shell"><aside class="y-sb" id="y-sidebar" aria-label="Main"></aside><div class="y-main"><main id="main" class="y-page">
<h1 class="y-h1" id="h">Board</h1><p><button type="button" id="dlg">Open a dialog</button> <span draggable="true" id="card">Drag me</span></p>
<dialog id="d"><p>A dialog</p><button type="button" id="dclose">Close</button></dialog></main></div></div></body></html>`;
const APP = `window.posts = [];
const fetchFn = async (u, i = {}) => i.method === 'POST' ? (posts.push(JSON.parse(i.body)), new Response('{"ok":true}')) : new Response(JSON.stringify({ seen_version: window.SEEN ?? null }));
window.shell = YondrShell.mount({ tool: 'Tasks', home: '/', user: 'sam@overyondr.com', search: { label: 'Search', kbd: '/' }, action: { label: 'New task', icon: 'plus', href: '#new' },
  groups: [{ items: [{ id: 'home', label: 'My tasks', icon: 'home', href: '#home', count: 3, countLabel: '3 due' }, { id: 'board', label: 'Board', icon: 'board', href: '#board' }] }],
  foot: [{ id: 'tour', label: 'Tour', icon: 'help', onClick: () => window.tour && window.tour.start() }], me: { email: 'sam@overyondr.com', name: 'Sam Rivers' }, active: 'home' });
document.getElementById('dlg').onclick = () => document.getElementById('d').showModal();
document.getElementById('dclose').onclick = () => document.getElementById('d').close();
window.makeTour = (steps, version) => YondrTour.create({ id: 'demo', version, steps, user: 'sam@overyondr.com', fetchFn });`;
const server = createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  const files = { '/yondr-ui.css': ['text/css', shared('yondr-ui.css')], '/yondr-tour.css': ['text/css', shared('yondr-tour.css')], '/yondr-shell.js': ['text/javascript', shared('yondr-shell.js')],
    '/yondr-tour.js': ['text/javascript', shared('yondr-tour.js')], '/app.js': ['text/javascript', APP] };
  const f = files[u.pathname] || ['text/html', PAGE(u.searchParams.get('rail') ? 'data-sidebar="rail"' : '')];
  r.writeHead(200, { 'content-type': f[0] }); r.end(f[1]);
}).listen(0);
const BASE = `http://localhost:${server.address().port}/`;
const problems = [];
const ok = (c, m) => { if (!c) problems.push(m); };
const browser = await pw.chromium.launch();
const left = (p) => p.evaluate(() => Math.round(document.querySelector('.y-main').getBoundingClientRect().left));
const sbw = (p) => p.evaluate(() => Math.round(document.querySelector('.y-sb').getBoundingClientRect().width));
const peeking = (p) => p.evaluate(() => document.documentElement.classList.contains('y-peek'));
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(BASE);
  await p.waitForFunction(() => window.shell);
  ok((await sbw(p)) === 64 && (await left(p)) === 64, `default: the rail (sidebar ${await sbw(p)} px, page at ${await left(p)} px)`);
  const delay = await p.evaluate(() => YondrShell.PEEK_DELAY);
  // A quick pass across the rail: no peek.
  await p.mouse.move(400, 300); await p.mouse.move(30, 300, { steps: 4 }); await p.waitForTimeout(120); await p.mouse.move(400, 320, { steps: 4 });
  await p.waitForTimeout(delay + 200);
  ok(!(await peeking(p)), 'hover intent: a quick pass across the rail must not open it');
  // Moving along the rail without resting: still no peek.
  await p.mouse.move(30, 200);
  for (let y = 200; y < 200 + 12 * 30; y += 30) { await p.mouse.move(30, y); await p.waitForTimeout(delay / 3); }
  ok(!(await peeking(p)), 'hover intent: moving along the rail without resting must not open it');
  await p.mouse.move(400, 300); await p.waitForTimeout(400);
  // Rest on it: it peeks after PEEK_DELAY, over the page, no layout shift.
  const before = await left(p);
  await p.mouse.move(30, 260); await p.waitForTimeout(delay - 150);
  ok(!(await peeking(p)), `hover intent: not before ${delay} ms`);
  await p.waitForTimeout(350);
  ok(await peeking(p), `resting on the rail for ${delay} ms opens the peek`);
  ok((await sbw(p)) === 248, `the peek is 248 px wide (${await sbw(p)})`);
  ok((await left(p)) === before, `no layout shift: the page stays at ${before} px (now ${await left(p)})`);
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('.y-sb')).boxShadow !== 'none'), 'the peek has a soft shadow');
  ok(await p.locator('[data-y-id="home"] .y-sb-cnt').evaluate((e) => getComputedStyle(e).fontSize !== '0px'), 'peeking: counts as full numbers');
  ok(await p.locator('.y-sb-pin').isVisible(), 'peeking: the pin is shown');
  // Leave: closes after the grace period.
  await p.mouse.move(700, 300); await p.waitForTimeout(120);
  ok(await peeking(p), 'leaving: a grace period before it closes');
  await p.waitForTimeout(400);
  ok(!(await peeking(p)), 'leaving: closed after the grace period');
  ok(await p.locator('[data-y-id="home"] .y-sb-cnt').evaluate((e) => getComputedStyle(e).fontSize === '0px'), 'the rail: counts as dots');
  // Escape closes it.
  await p.mouse.move(30, 260); await p.waitForTimeout(delay + 150);
  await p.keyboard.press('Escape');
  ok(!(await peeking(p)), 'Escape closes the peek');
  await p.mouse.move(700, 300); await p.waitForTimeout(400);
  // Keyboard focus opens it; focus leaving closes it.
  await p.locator('#h').evaluate((e) => { e.tabIndex = -1; e.focus(); });
  await p.evaluate(() => document.querySelector('.y-sb-search').focus()); // as Tab would (keyboard)
  await p.keyboard.press('Shift'); await p.evaluate(() => { document.querySelector('#h').focus(); });
  await p.keyboard.press('Tab'); // from the page, Tab moves on; then Shift+Tab back into the sidebar's last item
  await p.evaluate(() => document.querySelector('[data-y-id="board"]').blur());
  await p.keyboard.down('Shift'); for (let i = 0; i < 3; i++) await p.keyboard.press('Tab'); await p.keyboard.up('Shift');
  const inSb = await p.evaluate(() => document.querySelector('.y-sb').contains(document.activeElement));
  ok(inSb && (await peeking(p)), 'keyboard focus in the rail opens the peek');
  await p.evaluate(() => document.querySelector('#dlg').focus());
  await p.waitForTimeout(50);
  ok(!(await peeking(p)), 'focus leaving the sidebar closes the peek');
  // Never during a drag (mouse button held), nor while a dialog is open.
  await p.mouse.move(600, 400); await p.mouse.down(); await p.mouse.move(30, 300, { steps: 6 }); await p.waitForTimeout(delay + 300);
  ok(!(await peeking(p)), 'no peek while dragging (button held)');
  await p.mouse.up(); await p.mouse.move(700, 300); await p.waitForTimeout(400);
  await p.click('#dlg'); await p.mouse.move(30, 300); await p.waitForTimeout(delay + 300);
  ok(!(await peeking(p)), 'no peek while a dialog is open');
  await p.keyboard.press('Escape'); await p.mouse.move(700, 300); await p.waitForTimeout(400);
  // Pin: docks (pushes the page), aria-pressed, survives a reload, applied before first paint; "[" unpins.
  await p.mouse.move(30, 300); await p.waitForTimeout(delay + 150);
  await p.click('.y-sb-pin');
  ok((await left(p)) === 248 && !(await peeking(p)), `pinned: docked at 248 px (page at ${await left(p)})`);
  ok((await p.getAttribute('.y-sb-pin', 'aria-pressed')) === 'true', 'pinned: aria-pressed="true"');
  await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.earlyDocked = document.documentElement.classList.contains('y-docked'); }));
  await p.reload(); await p.waitForFunction(() => window.shell);
  ok((await left(p)) === 248, 'pinned: remembered after a reload');
  ok(await p.evaluate(() => window.earlyDocked), 'pinned: applied before first paint (no open-then-close)');
  await p.keyboard.press('['); await p.waitForTimeout(50);
  ok((await left(p)) === 64, '"[" unpins');
  await p.keyboard.press('['); await p.waitForTimeout(50);
  ok((await left(p)) === 248, '"[" pins again');
  // A wide canvas (data-sidebar="rail") stays the rail even when pinned, and can still peek; the pin is hidden there.
  await p.goto(BASE + '?rail=1'); await p.waitForFunction(() => window.shell);
  ok((await left(p)) === 64, 'data-sidebar="rail": the rail even when pinned');
  await p.mouse.move(30, 300); await p.waitForTimeout(delay + 150);
  ok((await peeking(p)) && (await left(p)) === 64, 'data-sidebar="rail": peeks over the page');
  ok(!(await p.locator('.y-sb-pin').isVisible()), 'data-sidebar="rail": no pin');
  await p.mouse.move(700, 300); await p.waitForTimeout(400);
  // The attribute can change while the page is open (a single-page app moving to its board).
  await p.goto(BASE); await p.waitForFunction(() => window.shell);
  await p.evaluate(() => document.body.setAttribute('data-sidebar', 'rail')); await p.waitForTimeout(50);
  ok((await left(p)) === 64, 'data-sidebar="rail" set later: back to the rail');
  await p.evaluate(() => document.body.removeAttribute('data-sidebar')); await p.waitForTimeout(50);
  ok((await left(p)) === 248, 'data-sidebar removed: docked again');
  // Narrow screens: always the rail.
  await p.setViewportSize({ width: 900, height: 800 }); await p.waitForTimeout(100);
  ok((await left(p)) === 64, 'below 1024 px: the rail even when pinned');
  ok(errors.length === 0, 'no page errors: ' + errors.join('; '));
  await ctx.close();

  // Phones: the drawer, unchanged; no peek.
  const ph = await (await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true })).newPage();
  await ph.goto(BASE); await ph.waitForFunction(() => window.shell);
  ok(await ph.locator('.y-mbar-menu').isVisible(), 'phone: the menu button');
  await ph.click('.y-mbar-menu'); await ph.waitForTimeout(400);
  ok(await ph.evaluate(() => document.documentElement.classList.contains('y-drawer-open')), 'phone: the menu opens the drawer');
  ok(await ph.evaluate(() => document.querySelector('.y-sb').contains(document.activeElement)), 'phone: focus moves into the drawer');
  ok(await ph.locator('[data-y-id="board"] .y-sb-lb').isVisible(), 'phone: the drawer shows labels');
  await ph.keyboard.press('Escape');
  ok(!(await ph.evaluate(() => document.documentElement.classList.contains('y-drawer-open'))), 'phone: Escape closes the drawer');
  ok(!(await peeking(ph)), 'phone: never a peek');
  ok((await ph.evaluate(() => document.documentElement.scrollWidth)) <= 375, 'phone: no sideways scroll');
  await ph.context().close();

  // The tour on the same page: first visit (a missing target is skipped, a minor step left out), Skip counts as seen,
  // the Tour button replays it, a mini tour after a version bump, the spotlight is Dark Green (never Lichen).
  const tp = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await tp.goto(BASE); await tp.waitForFunction(() => window.shell);
  const steps = [{ id: 'a', target: '[data-y-id="home"]', title: 'My tasks', body: 'a' }, { id: 'gone', target: '#nope', title: 'Gone', body: 'x' },
    { id: 'b', target: '#h', title: 'Board', body: 'b' }, { id: 'n', target: '#h', title: 'New', body: 'n', since: 2, major: false }];
  ok(await tp.evaluate(async (s) => { window.tour = makeTour(s, 2); return tour.auto(); }, steps), 'tour: first visit shows');
  const cnt = await tp.locator('.yt-count').textContent();
  ok(cnt.includes('1 of 2'), `tour: missing target skipped, minor step left out (${cnt})`);
  const ring = await tp.locator('.yt-ring').evaluate((e) => getComputedStyle(e).boxShadow);
  ok(ring.includes('rgb(28, 48, 11)') && !/218, 255, 107/.test(ring), 'tour: the spotlight is Dark Green, never Lichen');
  ok(await peeking(tp), 'tour: a step about a sidebar item opens the rail (labels showing)');
  await tp.click('[data-yt-next]'); await tp.waitForTimeout(100);
  ok(!(await peeking(tp)), 'tour: a step about the page closes it again');
  await tp.click('[data-yt-back]'); await tp.waitForTimeout(100);
  await tp.click('[data-yt-skip]');
  ok(!(await peeking(tp)), 'tour: closing the tour closes the rail it opened');
  ok((await tp.locator('.yt-root').count()) === 0 && (await tp.evaluate(() => posts.some((x) => x.seen_version === 2))), 'tour: Skip closes it and counts as seen');
  await tp.click('[data-y-id="tour"]');
  ok((await tp.locator('.yt-root').count()) === 1, 'tour: the Tour button replays it');
  await tp.keyboard.press('Escape');
  ok((await tp.evaluate(async (s) => { window.SEEN = 1; localStorage.clear(); const t = makeTour(s, 2); await t.auto(); return document.querySelector('.yt-count') && document.querySelector('.yt-count').textContent; }, steps)) === 'New · 1 of 1', 'tour: a mini tour of the new step after a bump');
  await tp.context().close();
} finally {
  await browser.close();
  server.close();
}
if (problems.length) { console.log(`shell check problems (${problems.length}):\n  ${problems.join('\n  ')}`); process.exit(1); }
console.log('shell check clean: rail, hover intent, peek without layout shift, grace, Escape, keyboard, drag, dialog, pin, rail-only, narrow, phone drawer, tour');
