// The Yondr home's behaviour check (/; handbook 13 "The Yondr home"), at 375, 768, 1280 and 1440 px:
// - the bottom sheet: role=dialog + aria-modal; focus moves in and stays in (Tab and Shift+Tab); the page behind is inert;
//   Escape, ×, the scrim and a drag down past a third close it (focus back on the opener); a short drag springs back;
//   250 ms up / 200 ms down; under reduced motion a fade (no slide); on phones full height with the stages as a list;
// - "Later" moves to the next thing; the clear state; the requester's simpler set;
// - search everything: Cmd/Ctrl+K and "/" open it, results from the hub, arrow keys, Escape;
// - a click crawl: every button in the page and the sheet is pressed, no page errors, every link is a safe Yondr link;
// - axe (WCAG 2.2 A/AA) on the page, the open sheet and the search, when axe-core is available.
//
//   npm run build && npm run check:home                 # exit 1 with a list of problems
//   npm run check:home -- --shots DIR                   # also save 2x screenshots
//   AXE_PATH=/path/to/axe.min.js npm run check:home     # axe-core's browser file (no dependency here)
//
// Like the layout check: a globally installed Playwright, no dependency in package.json; it skips without one. The built
// page is served as https://overyondrdev.com/ and the hub API answers from scripts/hub-fixture.mjs (fictional).
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { hubRoute } from './hub-fixture.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const SHOTS = arg('--shots');
const WIDTHS = (process.env.WIDTHS || "375,768,1280,1440").split(",").map(Number);
const PORTAL = 'https://overyondrdev.com';
const req = createRequire(import.meta.url);
function load(name) {
  try { return req(name); } catch {}
  try { return req(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), name)); } catch {}
  return null;
}
const pw = load('playwright');
if (!pw) { console.log('home check skipped: no global Playwright (npm i -g playwright && npx playwright install chromium)'); process.exit(0); }
if (!existsSync('dist/portal.html')) { console.error('dist/ has no home page (portal.html): run npm run build first'); process.exit(1); }
const AXE = [process.env.AXE_PATH, (() => { try { return req.resolve('axe-core/axe.min.js'); } catch { return null; } })()].find((p) => p && existsSync(p));

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
function serve(route) {
  const p = new URL(route.request().url()).pathname;
  const file = p === '/' ? 'dist/portal.html' : join('dist', decodeURIComponent(p));
  if (!file.startsWith('dist') || !existsSync(file)) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ status: 200, contentType: TYPES[extname(file)] || 'application/octet-stream', body: readFileSync(file) });
}

const problems = [];
const fail = (where, msg) => problems.push(`${where}: ${msg}`);
const browser = await pw.chromium.launch(process.env.E2E_CHROME ? { executablePath: process.env.E2E_CHROME } : {});

async function open(width, kind = 'busy', extra = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, deviceScaleFactor: SHOTS ? 2 : 1, ...extra });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route(`${PORTAL}/api/hub/**`, hubRoute(kind));
  // The home tour has been seen (check-portal-layout.mjs checks the tour itself).
  await page.route(`${PORTAL}/api/tour**`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"seen_version":1000,"ok":true}' }));
  await page.route(`${PORTAL}/**`, (r) => (/^\/api\/(hub\/|tour)/.test(new URL(r.request().url()).pathname) ? r.fallback() : serve(r)));
  await page.route('https://auth.overyondrdev.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"people":[],"photos":{}}' }));
  // Links are never followed: the crawl only checks them.
  await page.route(/^https:\/\/(?!overyondrdev\.com\/)/, (r) => r.fulfill({ status: 204, body: '' }));
  await page.goto(`${PORTAL}/`);
  await page.waitForSelector('.hn-next h2, .hn-done');
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page, errors };
}
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, name + '.png') }); } };
const active = (page) => page.evaluate(() => { const a = document.activeElement; return a ? (a.closest('#hn-sheet') ? 'sheet' : a.closest('#hn-find') ? 'find' : a.matches('[data-hn-open]') ? 'opener' : a.tagName + '.' + a.className) : 'none'; });
async function axe(page, where) {
  if (!AXE) return;
  await page.addScriptTag({ path: AXE });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations
    .map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, target: v.nodes[0] && v.nodes[0].target.join(' ') })));
  for (const v of r) if (v.impact === 'serious' || v.impact === 'critical') fail(where, `axe ${v.impact} ${v.id} ×${v.n} (${v.target})`);
}

for (const width of WIDTHS) {
  const W = `${width}px`;
  // ------------------------------------------------ the page, then the sheet
  {
    const { ctx, page, errors } = await open(width);
    await shot(page, `home-${width}`);
    await axe(page, `${W} page`);
    const sheet = page.locator('#hn-sheet');
    if ((await sheet.getAttribute('role')) !== 'dialog' || (await sheet.getAttribute('aria-modal')) !== 'true') fail(W, 'the sheet is not role=dialog aria-modal');

    // open: focus in, page behind inert, slide-up timing
    await page.click('[data-hn-open]');
    await page.waitForTimeout(350);
    if (!(await sheet.isVisible())) fail(W, 'the sheet did not open');
    if ((await active(page)) !== 'sheet') fail(W, 'focus did not move into the sheet');
    if (!(await page.evaluate(() => document.getElementById('hn-shell').inert))) fail(W, 'the page behind is not inert');
    if ((await page.locator('[data-hn-open]').getAttribute('aria-expanded')) !== 'true') fail(W, 'opener aria-expanded not true');
    const up = await page.evaluate(() => getComputedStyle(document.getElementById('hn-sheet')).transitionDuration);
    if (!/0\.25s/.test(up)) fail(W, `open transition is ${up}, not 250 ms`);
    await shot(page, `home-sheet-${width}`);
    await axe(page, `${W} sheet`);
    // focus trap: 40 Tabs forward and 40 back never leave the sheet
    for (const key of ['Tab', 'Shift+Tab']) for (let i = 0; i < 40; i++) {
      await page.keyboard.press(key);
      if ((await active(page)) !== 'sheet') { fail(W, `${key} left the sheet after ${i + 1} presses`); break; }
    }
    // phone: full height, stages as a list
    if (width <= 720) {
      const box = await sheet.boundingBox();
      if (box.y > 12) fail(W, `phone sheet starts at y=${Math.round(box.y)}, not full height`);
      const xs = await page.$$eval('.hn-st', (els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
      if (new Set(xs).size !== 1) fail(W, 'phone stages are not one vertical list');
    } else {
      const xs = await page.$$eval('.hn-st', (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      if (width >= 1024 && new Set(xs).size !== 1) fail(W, 'desktop stages are not side by side');
    }
    // crawl the sheet: every link is a safe Yondr link
    const bad = await page.$$eval('#hn-sheet a[href]', (as) => as.map((a) => a.getAttribute('href')).filter((h) => !/^(\/(?!\/)|https:\/\/([a-z0-9-]+\.)*overyondrdev\.com(\/|$)|mailto:)/.test(h)));
    if (bad.length) fail(W, `unsafe links in the sheet: ${bad.join(', ')}`);
    // Escape closes, focus back on the opener, close timing
    await page.keyboard.press('Escape');
    const down = await page.evaluate(() => getComputedStyle(document.getElementById('hn-sheet')).transitionDuration);
    if (!/0\.2s/.test(down)) fail(W, `close transition is ${down}, not 200 ms`);
    await page.waitForTimeout(300);
    if (await sheet.isVisible()) fail(W, 'Escape did not close the sheet');
    if ((await active(page)) !== 'opener') fail(W, 'focus did not return to the opener after Escape');
    if (await page.evaluate(() => document.getElementById('hn-shell').inert)) fail(W, 'the page stayed inert after closing');
    // × closes
    await page.click('[data-hn-open]'); await page.waitForTimeout(300);
    await page.click('[data-hn-close]'); await page.waitForTimeout(300);
    if (await sheet.isVisible()) fail(W, '× did not close the sheet');
    // the scrim closes (above the sheet's top edge)
    await page.click('[data-hn-open]'); await page.waitForTimeout(300);
    const top = (await sheet.boundingBox()).y;
    if (top > 20) { await page.mouse.click(width / 2, top / 2); await page.waitForTimeout(300); if (await sheet.isVisible()) fail(W, 'a scrim click did not close the sheet'); }
    else await page.keyboard.press('Escape'), await page.waitForTimeout(300);
    // drag: a short drag springs back; past a third closes
    await page.click('[data-hn-open]'); await page.waitForTimeout(300);
    const grab = await page.locator('[data-hn-grab]').boundingBox();
    const h = (await sheet.boundingBox()).height;
    const gx = grab.x + grab.width / 2, gy = grab.y + grab.height / 2;
    await page.mouse.move(gx, gy); await page.mouse.down(); await page.mouse.move(gx, gy + h * 0.15, { steps: 6 }); await page.mouse.up();
    await page.waitForTimeout(350);
    if (!(await sheet.isVisible())) fail(W, 'a short drag closed the sheet');
    const back = await sheet.boundingBox();
    if (Math.abs(back.height - h) > 2 || (await page.evaluate(() => document.getElementById('hn-sheet').style.getPropertyValue('--hn-drag')))) fail(W, 'a short drag did not spring back');
    await page.mouse.move(gx, gy); await page.mouse.down(); await page.mouse.move(gx, gy + h * 0.45, { steps: 8 }); await page.mouse.up();
    await page.waitForTimeout(350);
    if (await sheet.isVisible()) fail(W, 'a drag past a third did not close the sheet');

    // "Later" moves to the next thing
    const first = await page.textContent('.hn-next h2');
    await page.click('[data-hn-later]');
    const second = await page.textContent('.hn-next h2');
    if (first === second) fail(W, '"Later" did not move to the next thing');
    if ((await page.evaluate(() => document.activeElement && document.activeElement.matches('[data-hn-do]'))) !== true) fail(W, 'after "Later", focus is not on "Do it"');

    // search everything
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
    if (!(await page.locator('#hn-find').isVisible())) fail(W, 'Ctrl+K did not open search');
    await page.fill('[data-hn-q]', 'as');
    await page.waitForSelector('[role=option]');
    const n = await page.locator('[role=option]').count();
    if (n < 4) fail(W, `search showed ${n} results, expected 4`);
    await page.keyboard.press('ArrowDown');
    if ((await page.locator('[role=option][aria-selected=true]').count()) !== 1) fail(W, 'arrow keys do not select a result');
    await shot(page, `home-search-${width}`);
    await axe(page, `${W} search`);
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); if ((await active(page)) !== 'find') { fail(W, 'Tab left the search dialog'); break; } }
    await page.keyboard.press('Escape');
    if (await page.locator('#hn-find').isVisible()) fail(W, 'Escape did not close search');
    await page.keyboard.press('/');
    if (!(await page.locator('#hn-find').isVisible())) fail(W, '"/" did not open search');
    await page.keyboard.press('Escape');

    // crawl the page: press every visible button (not links), no errors; links are safe Yondr links
    const buttons = await page.$$eval('button', (bs) => bs.filter((b) => b.offsetParent !== null && !b.closest('#hn-sheet, #hn-find')).length);
    for (let i = 0; i < buttons; i++) {
      const b = page.locator('button:visible').nth(i);
      if (!(await b.count())) break;
      await b.click({ timeout: 2000 }).catch(() => {});
      await page.keyboard.press('Escape');
      if (width <= 720) await page.evaluate(() => document.documentElement.classList.contains('y-drawer-open') && document.querySelector('.y-sb-close') && document.querySelector('.y-sb-close').click());
      await page.waitForTimeout(120);
      if (process.env.DEBUG_CRAWL) console.log(i, (await b.textContent().catch(() => '?')).trim().slice(0, 24), await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
    }
    const unsafe = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')).filter((h) => !/^(#|\/(?!\/)|https:\/\/([a-z0-9-]+\.)*overyondrdev\.com(\/|$)|mailto:)/.test(h)));
    if (unsafe.length) fail(W, `unsafe links: ${unsafe.join(', ')}`);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (sideways > 0) {
      const wide = await page.evaluate(() => { const vw = document.documentElement.clientWidth; return [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > vw + 1).slice(0, 3).map((e) => `<${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}>`).join(' '); });
      fail(W, `sideways scroll of ${sideways}px (${wide})`);
    }
    for (const e of errors) fail(W, `page error: ${e}`);
    await ctx.close();
  }
  // ------------------------------------------------ reduced motion: a fade, no slide
  {
    const { ctx, page } = await open(width, 'busy', { reducedMotion: 'reduce' });
    await page.click('[data-hn-open]');
    const t = await page.evaluate(() => { const s = getComputedStyle(document.getElementById('hn-sheet')); return { transform: s.transform, prop: s.transitionProperty }; });
    if (t.transform !== 'none' || !/opacity/.test(t.prop) || /transform/.test(t.prop)) fail(`${W} reduced motion`, `the sheet slides (${JSON.stringify(t)})`);
    await page.waitForTimeout(250);
    if (!(await page.locator('#hn-sheet').isVisible())) fail(`${W} reduced motion`, 'the sheet did not open');
    await page.keyboard.press('Escape');
    await ctx.close();
  }
  // ------------------------------------------------ the clear state and the requester's simple set
  {
    const { ctx, page, errors } = await open(width, 'clear');
    if (!(await page.locator('.hn-done').isVisible())) fail(`${W} clear`, 'no "all caught up" state');
    await shot(page, `home-clear-${width}`);
    for (const e of errors) fail(`${W} clear`, `page error: ${e}`);
    await ctx.close();
  }
  {
    const { ctx, page } = await open(width, 'requester');
    const apps = await page.$$eval('.y-sb [data-y-id]', (els) => els.map((e) => e.dataset.yId));
    for (const id of ['tasks', 'ads', 'feedback']) if (apps.includes(id)) fail(`${W} requester`, `sees ${id}`);
    if (await page.locator('[data-hn-week]').isVisible()) fail(`${W} requester`, 'sees a Tasks week');
    await shot(page, `home-requester-${width}`);
    await ctx.close();
  }
}
await browser.close();
if (!AXE) console.log('note: axe-core not found (set AXE_PATH to axe.min.js); accessibility rules not run');
if (problems.length) { console.log(`home check problems (${problems.length}):\n  ${problems.join('\n  ')}`); process.exit(1); }
console.log(`home check clean at ${WIDTHS.join(', ')} px${AXE ? ' (with axe)' : ''}`);
