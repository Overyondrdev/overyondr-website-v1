// Layout check of the Dev Portal pages and the sign-in pages (handbook 13: previews and text never overlap, leave room
// for the feedback tab, no clipped text, no sideways scroll). V1 site pages are not checked: they must match
// Squarespace exactly.
//
//   npm run build && npm run check:layout            # exit 1 with a list of problems
//   npm run check:layout -- --shots DIR              # also save 2x screenshots of each page and width into DIR
//   YONDR_FONTS_DIR=DIR npm run check:layout          # with the brand fonts from DIR (outside the repository)
//
// No dependency in package.json: it uses a Playwright installed globally (`npm i -g playwright` and
// `npx playwright install chromium`; Claude cloud sessions have one). Without one it says so and exits 0.
// Nothing is deployed or signed in: the built pages in dist/ are served to the browser as https://overyondrdev.com
// (as the Worker would, signed in as a fictional person, with the feedback widget added like `withWidget`), and the
// sign-in pages are rendered from auth/src/pages.js. The widget is the live widget.js; its API is answered here, so
// nothing reaches the feedback tool. If widget.js can't be fetched, the tab's usual place is checked instead.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { layoutProblems } from './layout.mjs';
import { signInPage, messagePage } from '../auth/src/pages.js';
import { hubRoute } from './hub-fixture.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const SHOTS = arg('--shots');
const WIDTHS = [375, 768, 1024, 1280, 1440];
const EMAIL = 'you@overyondr.com'; // fictional
const PORTAL = 'https://overyondrdev.com';
const AUTH = 'https://auth.overyondrdev.com';
const FEEDBACK = 'https://feedback.overyondrdev.com';

function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try { return req('playwright'); } catch {}
  try { return req(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright')); } catch {}
  return null;
}
const pw = loadPlaywright();
if (!pw) {
  console.log('layout check skipped: no global Playwright (npm i -g playwright && npx playwright install chromium)');
  process.exit(0);
}
if (!existsSync('dist/portal.html')) {
  console.error('dist/ has no portal pages: run npm run build first');
  process.exit(1);
}

// The portal routes (src/worker/index.js) and their built pages.
const PORTAL_PAGES = { '/': 'portal.html', '/website': 'portal-website.html', '/autofix-test': 'portal-autofix-test.html', '/design': 'portal-design.html', '/classic': 'portal-classic.html' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.json': 'application/json' };
// The brand type: the Worker serves /fonts/* from R2 to signed-in people. Locally, point YONDR_FONTS_DIR at a folder
// holding the woff2 files (never in a repository) to check with them; without it the metric-matched fallbacks show.
const FONTS_DIR = process.env.YONDR_FONTS_DIR;
function portalResponse(path) {
  if (FONTS_DIR && /^\/fonts\/205tf-[\w-]+\.woff2$/.test(path) && existsSync(join(FONTS_DIR, path.slice(7))))
    return { status: 200, contentType: 'font/woff2', body: readFileSync(join(FONTS_DIR, path.slice(7))) };
  const file = PORTAL_PAGES[path] ? join('dist', PORTAL_PAGES[path]) : join('dist', decodeURIComponent(path));
  if (!file.startsWith('dist') || !existsSync(file)) return { status: 404, body: 'not found' };
  let body = readFileSync(file);
  if (PORTAL_PAGES[path]) { // as withWidget: no website toolbar on the home page
    const toolbar = path === '/' || path === '/design' || path === '/classic' ? '' : ' data-toolbar="website"';
    body = body.toString().replace('</body>', `<script src="${FEEDBACK}/widget.js" data-project="portal"${toolbar} defer></script></body>`);
  }
  return { status: 200, contentType: TYPES[extname(file)] || 'application/octet-stream', body };
}

// The sign-in pages people can see (auth/src/index.js), with the longest site names and messages.
const ret = (host) => `https://${host}/`;
const AUTH_PAGES = {
  '/login': signInPage({ ret: ret('overyondrdev.com'), domain: 'overyondr.com', hours: 24 }),
  '/login-assets': signInPage({ ret: ret('staging-assets.overyondrdev.com'), domain: 'overyondr.com', hours: 24, heading: 'Sign in again' }),
  '/wrong-account': signInPage({ ret: ret('requests.overyondrdev.com'), domain: 'overyondr.com', hours: 24, switchAccount: true,
    notice: { tone: 'bad', html: 'That was <b>a.long.personal.address@example.com</b>, a personal Google account. Use your @overyondr.com account.' } }),
  '/signed-out': signInPage({ ret: ret('overyondrdev.com'), domain: 'overyondr.com', hours: 24, heading: 'Signed out', notice: { tone: 'ok', html: 'You’re signed out of every Yondr preview site.' } }),
  '/signed-in': messagePage({ title: 'Signed in', heading: 'You’re signed in', html: `as <b>${EMAIL}</b>. <a href="/logout">Sign out</a>`, button: { href: PORTAL, label: 'Go to overyondrdev.com' } }),
  '/not-found': messagePage({ title: 'Not found', heading: 'Page not found', html: 'This address isn’t part of the Yondr sign-in.', button: { href: PORTAL, label: 'Go to overyondrdev.com' } }),
  '/error': messagePage({ title: 'Something went wrong', heading: 'Something went wrong', html: 'Please try again in a moment.' }),
};

async function quietFeedback(page) {
  const cors = { 'access-control-allow-origin': PORTAL, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type, x-yondr-feedback',
    'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS', 'content-type': 'application/json' };
  // admin: true shows the portal's "Feedback dashboard" link too (the fuller layout).
  await page.route(`${FEEDBACK}/api/**`, (route) => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: cors })
    : route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ email: EMAIL, name: 'You', admin: true, role: 'admin', items: [], enabled: false }) }));
}

// The portal's panels and cards (tiles, previews) keep the tab's strip clear too, not only their text: a tab laid
// over a card's edge or a preview image looks broken (handbook 13 "Leave room for the feedback tab").
// The Mist band (.y-band) is full width by design: its content keeps the strip clear (the kit's --y-tab-room).
const PANELS = '.tile, .soon li, .cards > .card, .pt-foot nav, .hn-next, .hn-done, .hn-opener button, .hn-qa, .hn-search';
async function panelsUnderTab(page) {
  return page.evaluate((sel) => {
    const vw = document.documentElement.clientWidth;
    const host = document.getElementById('yondr-feedback');
    const l = host && host.shadowRoot && host.shadowRoot.querySelector('.launcher');
    const r = l && getComputedStyle(l).display !== 'none' ? l.getBoundingClientRect() : null;
    const stripLeft = r && r.width > 1 ? Math.min(r.left, vw - (vw <= 480 ? 34 : 44)) : vw - (vw <= 480 ? 34 : 44);
    return [...document.querySelectorAll(sel)].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 1 && b.right > stripLeft + 1; })
      .map((e) => `under the feedback tab: <${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}> reaches x=${Math.round(e.getBoundingClientRect().right)} (tab strip starts at ${Math.round(stripLeft)})`);
  }, PANELS);
}

const browser = await pw.chromium.launch();
const problems = [];
// [label, url, isSignInPage]
const pages = [...Object.keys(PORTAL_PAGES).map((p) => ['portal ' + p, PORTAL + p, false]), ...Object.keys(AUTH_PAGES).map((p) => ['sign-in ' + p, AUTH + p, true])];
try {
  for (const width of WIDTHS) {
    for (const [label, url, signIn] of pages) {
      const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 800 : 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
      // The website tour has been seen (widget cookie), so the page itself is checked, not the tour on top of it.
      await ctx.addCookies([{ name: 'yfb_tour', value: 'done', domain: '.overyondrdev.com', path: '/', secure: true, sameSite: 'Lax' }]);
      const page = await ctx.newPage();
      // The Yondr home's hub API answers from the fictional fixture (scripts/hub-fixture.mjs), so the home (/) is checked full.
      await page.route(`${PORTAL}/**`, (r) => {
        const p = new URL(r.request().url()).pathname;
        // The home tour has been seen (the current version), so the page itself is checked; the tour has its own pass below.
        if (p === '/api/tour') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ seen_version: r.request().method() === 'GET' ? 1000 : null, ok: true }) });
        return p.startsWith('/api/hub/') ? hubRoute('busy')(r) : r.fulfill(portalResponse(p));
      });
      await page.route(`${AUTH}/**`, (r) => {
        const html = AUTH_PAGES[new URL(r.request().url()).pathname];
        return html ? r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }) : r.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
      });
      await quietFeedback(page);
      // As portalPage in the Worker: the signed-in person's email.
      await page.addInitScript((email) => document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('[data-user-email]').forEach((e) => { e.textContent = email; });
        document.querySelectorAll('[data-who]').forEach((e) => e.removeAttribute('data-anon'));
      }), EMAIL);
      try {
        await page.goto(url);
        await page.waitForLoadState('networkidle').catch(() => {});
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);
        // The sign-in pages have no feedback widget: no tab strip there.
        const opts = signIn ? { tabStrip: { wide: 0, narrow: 0 } } : {};
        for (const p of await layoutProblems(page, opts)) problems.push(`${label} at ${width}px: ${p}`);
        if (!signIn) for (const p of await panelsUnderTab(page)) problems.push(`${label} at ${width}px: ${p}`);
        if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `${label.replace(/\W+/g, '-')}-${width}.png`), fullPage: true }); }
      } catch (e) {
        problems.push(`${label} at ${width}px: could not check (${e.message.split('\n')[0]})`);
      }
      await ctx.close();
    }
  }
  // The home tour (yondr-tour.js) on a first visit: the card stays inside the window, nothing scrolls sideways, every
  // step can be reached; at 720 px and below it is a bottom card. With --shots, the first and a middle step.
  for (const width of [375, 768, 1280, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 800 : 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
    await ctx.addCookies([{ name: 'yfb_tour', value: 'done', domain: '.overyondrdev.com', path: '/', secure: true, sameSite: 'Lax' }]);
    const page = await ctx.newPage();
    await page.route(`${PORTAL}/**`, (r) => {
      const p = new URL(r.request().url()).pathname;
      if (p === '/api/tour') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r.request().method() === 'GET' ? { tour: 'home', seen_version: null } : { ok: true }) });
      return p.startsWith('/api/hub/') ? hubRoute('busy')(r) : r.fulfill(portalResponse(p));
    });
    await page.route(`${AUTH}/**`, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
    await quietFeedback(page);
    const label = `home tour at ${width}px`;
    try {
      await page.goto(PORTAL + '/');
      await page.waitForSelector('.yt-card', { timeout: 8000 });
      await page.evaluate(() => document.fonts.ready);
      for (let step = 1; ; step++) {
        await page.waitForTimeout(350);
        const r = await page.evaluate(() => {
          const c = document.querySelector('.yt-card').getBoundingClientRect();
          return { l: c.left, t: c.top, r: c.right, b: c.bottom, vw: document.documentElement.clientWidth, vh: innerHeight, sw: document.documentElement.scrollWidth,
            count: document.querySelector('.yt-count').textContent, last: document.querySelector('[data-yt-next]').textContent !== 'Next' };
        });
        if (r.l < 0 || r.t < 0 || r.r > r.vw || r.b > r.vh) problems.push(`${label}: step ${r.count} card outside the window`);
        if (r.sw > r.vw) problems.push(`${label}: step ${r.count} scrolls sideways`);
        if (width <= 720 && r.b < r.vh - 40 && r.t > 40) problems.push(`${label}: step ${r.count} is not a bottom (or top) card`);
        if (SHOTS && (step === 1 || step === 3)) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `home-tour-step${step}-${width}.png`) }); }
        if (r.last || step > 10) break;
        await page.click('[data-yt-next]');
      }
    } catch (e) {
      problems.push(`${label}: could not check (${e.message.split('\n')[0]})`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
if (problems.length) {
  console.log(`layout problems (${problems.length}):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`layout clean: ${pages.length} pages at ${WIDTHS.join(', ')} px`);
