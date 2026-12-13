// Routes requests by hostname; all content is static assets in dist/.
//   overyondrdev.com, www.  -> the Dev Portal: the Yondr home (/, what needs you across every portal) and its hub API
//                              (/api/hub/*, ./hub.js), Website Review (/website, V1 / V2 / V3), the UI kit (/design) and
//                              the previous home (/classic, until 20 Dec 2026); /home-next (the preview) 301s to /
//   v2.overyondrdev.com     -> NOT here: V2 is its own Worker (repo Overyondrdev/overyondr-website-v2)
//   anything else (v1.overyondrdev.com, and overyondr.com after cutover) -> the V1 site
import site from '../v1/site.json' with { type: 'json' };
import { loginUrl, yondrUser } from './yondr-session.js';
// The brand type (Exposure + Milling) for the Dev Portal pages: the canonical helper every tool copies (handbook 13).
import { isYondrFont, serveFont } from '../../scripts/shared/fonts.js';
// The hub behind the Yondr home: asks every portal what needs the signed-in person (handbook 02 "Hub API").
import { HUB_PATHS, hubPreflight, hubRoute } from './hub.js';
// The home tour's progress per person (D1 yondr-home, handbook 13 "Tours").
import { TOUR_PATH, tourRoute } from './tour.js';

// The feedback tool is its own Worker (repo Overyondrdev/yondr-feedback, feedback.overyondrdev.com). This site only
// embeds its script and sends the old dashboard address there.
const FEEDBACK = 'https://feedback.overyondrdev.com';

// Who is signed in: the Yondr Google sign-in session. DEV_EMAIL (.dev.vars, local only) is honoured on localhost only.
async function currentUser(request, env) {
  if (env.DEV_EMAIL && /^(localhost|127\.0\.0\.1)$/.test(new URL(request.url).hostname)) return { email: env.DEV_EMAIL };
  return yondrUser(request, env);
}

const PORTAL_HOSTS = new Set(['overyondrdev.com', 'www.overyondrdev.com']);
const SHARED_ASSET = /^\/(css|fonts|js|images|brand|_astro)\//;

// Portal pages: show who is signed in. (The dashboard link is revealed in the page for admins; see Portal.astro.)
async function portalPage(env, request, path) {
  const res = await serve(env, request, path);
  const user = await currentUser(request, env).catch(() => null);
  const email = user && user.email;
  if (!email) return res;
  return new HTMLRewriter()
    .on('[data-user-email]', { element(el) { el.setInnerContent(email); } })
    .on('[data-who]', { element(el) { el.removeAttribute('data-anon'); } })
    .transform(res);
}

function serve(env, request, path) {
  const url = new URL(request.url);
  url.pathname = path;
  url.search = '';
  return env.ASSETS.fetch(new Request(url, request));
}


// Licensed webfonts (205TF): the font licence covers one website (overyondr.com, which V1 replicates) but not a public
// repository, so these files live in the private R2 bucket `yondr-v1-licensed-fonts` (binding LICENSED_FONTS, key = the
// path without its leading slash) and are served here at the URLs the Squarespace CSS uses. Exactly these paths, GET
// and HEAD only, behind the same sign-in as every other file. Same caching as the other fonts (the static-assets
// default: revalidate with the ETag); no CORS. Font licence, 5 Dec 2026 (docs/handbook/10-decisions-log.md).
const LICENSED_FONTS = new Set([
  '/fonts/205tf-milling-triplex1mm-98ffbd27.woff2',
  '/fonts/205tf-milling-triplex1mmitalic-98ffbd27.woff2',
  '/fonts/205tf-exposure-30-eff83a20.woff2',
]);
async function licensedFont(request, env, url) {
  if (!LICENSED_FONTS.has(url.pathname) || !env.LICENSED_FONTS) return null;
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const obj = await env.LICENSED_FONTS.get(url.pathname.slice(1), { onlyIf: request.headers });
  if (!obj) return null; // not uploaded (e.g. a fresh local bucket): the normal 404 page
  const headers = new Headers({
    'content-type': 'font/woff2',
    'cache-control': 'public, max-age=0, must-revalidate',
    etag: obj.httpEtag,
  });
  if (DEV_HOST.test(url.hostname)) headers.set('X-Robots-Tag', 'noindex'); // as public/_headers does for the dev hosts
  if (!('body' in obj)) return new Response(null, { status: 304, headers }); // If-None-Match matched
  if (request.method === 'HEAD') obj.body.cancel();
  headers.set('content-length', String(obj.size));
  return new Response(request.method === 'HEAD' ? null : obj.body, { status: 200, headers });
}

// Squarespace served some pages only via query strings (blog authors, older-posts pages, RSS).
function queryRoute(url) {
  if (!url.search) return site.queryRoutes[url.pathname] || null; // e.g. /blog/tag/Yondr
  const exact = site.queryRoutes[url.pathname + url.search];
  if (exact) return exact;
  const wanted = [...url.searchParams].sort().join('&');
  for (const [from, to] of Object.entries(site.queryRoutes)) {
    const u = new URL(from, url);
    if (u.pathname === url.pathname && [...u.searchParams].sort().join('&') === wanted) return to;
  }
  return null;
}

// Feedback widget (with the website preview toolbar and tour): injected into every HTML page on the dev domains only
// (never on overyondr.com).
const DEV_HOST = /(^|\.)overyondrdev\.com$|^(127\.0\.0\.1|localhost)$/;
// The Dev Portal home and the UI kit page (/design) are not website pages, so they get the widget without the website
// toolbar and tour.
// Pages without the website toolbar: the Yondr home, the previous home and the UI kit page.
const NO_TOOLBAR = new Set(['/', '/classic', '/design']);
function withWidget(res, url) {
  const host = url.hostname;
  const type = res.headers.get('content-type') || '';
  if (!DEV_HOST.test(host) || !type.includes('text/html')) return res;
  const portal = PORTAL_HOSTS.has(host);
  const project = portal ? 'portal' : 'v1';
  const toolbar = portal && NO_TOOLBAR.has(url.pathname) ? '' : ' data-toolbar="website"';
  const tag = `<script src="${FEEDBACK}/widget.js" data-project="${project}"${toolbar} defer></script>`;
  return new HTMLRewriter()
    .on('body', { element(el) { el.append(tag, { html: true }); } })
    .transform(res);
}

async function route(request, env, user) {
  const url = new URL(request.url);
  const host = url.hostname;
  const font = await licensedFont(request, env, url);
  if (font) return font;

  if (PORTAL_HOSTS.has(host)) {
    if (url.pathname === '/') return portalPage(env, request, '/portal');
    if (url.pathname === '/website') return portalPage(env, request, '/portal-website');
    // The previous home (every portal as a tile), kept for a week after the new home went live on 13 Dec 2026 (handbook
    // 13 "The Yondr home"); remove it (and src/pages/portal-classic.astro) after 20 Dec 2026.
    if (url.pathname === '/classic') return portalPage(env, request, '/portal-classic');
    if (HUB_PATHS.has(url.pathname)) return hubRoute(request, env, user.email);
    if (url.pathname === TOUR_PATH) return tourRoute(request, env, user.email);
    if (url.pathname === '/website/') return Response.redirect(new URL('/website', url), 301);
    if (url.pathname === '/autofix-test') return portalPage(env, request, '/portal-autofix-test'); // auto-fix test page (Dev Portal only)
    if (url.pathname === '/design') return portalPage(env, request, '/portal-design'); // the UI kit, every component (handbook 13)
    if (url.pathname === '/admin' || url.pathname === '/admin/') return Response.redirect(FEEDBACK + '/admin', 301);
    if (SHARED_ASSET.test(url.pathname)) return env.ASSETS.fetch(request);
    return Response.redirect(new URL('/', url), 302);
  }

  // V1 site
  if (/^\/(portal|admin|__q\/)/.test(url.pathname)) return serve(env, request, '/__not_found__');
  const routed = queryRoute(url);
  if (routed) {
    const res = await serve(env, request, routed);
    if (routed.endsWith('.xml')) {
      const out = new Response(res.body, res);
      out.headers.set('Content-Type', 'application/rss+xml; charset=utf-8');
      return out;
    }
    return res;
  }
  return env.ASSETS.fetch(request);
}

// Security headers on every response this Worker returns: pages, static files, query-string pages, portal, redirects
// and the sign-in 302/401. Set only when absent, so a stricter header from the asset wins.
// - HSTS without includeSubDomains/preload: this Worker serves overyondr.com at cutover, and we must not commit
//   subdomains we don't run (Squarespace, HubSpot, shop) to HTTPS-only.
// - Permissions-Policy leaves display-capture at its default ('self'): the feedback widget runs in the page and
//   takes screenshots with getDisplayMedia.
// - CSP is report-only (violations show in the browser console; no report endpoint) on V1 and the portal: V1 is the
//   Squarespace page HTML with inline scripts/styles and HubSpot, Vimeo, Elfsight and Shopify embeds, and an
//   enforced policy could silently break one. Reviewed Dec 2026 (docs/OPERATIONS.md R18): a crawl of every page type
//   through the Worker found no violations, but the embeds' own follow-up loads (HubSpot form code, Elfsight apps)
//   could not be exercised, so it stays report-only until they have been checked in a real browser. Vimeo and
//   YouTube are iframes or links only, so they are in frame-src, not script-src. The inline HubSpot
//   hbspt.forms.create() calls and the portal's inline scripts need 'unsafe-inline' in script-src.
const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://feedback.overyondrdev.com https://js.hsforms.net https://*.hsforms.net " +
    'https://*.hsforms.com https://*.hubspot.com https://*.hs-scripts.com https://*.hscollectedforms.net ' +
    'https://static.elfsight.com https://*.elfsight.com https://*.elfsightcdn.com',
  "style-src 'self' 'unsafe-inline' https://feedback.overyondrdev.com https://*.elfsight.com https://*.elfsightcdn.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://feedback.overyondrdev.com https://*.elfsightcdn.com",
  "media-src 'self' blob: https:",
  "connect-src 'self' https://auth.overyondrdev.com https://feedback.overyondrdev.com https://*.hsforms.com https://*.hsforms.net https://*.hubspot.com " +
    'https://*.hubapi.com https://*.hscollectedforms.net https://*.elfsight.com https://*.elfsightcdn.com',
  'frame-src https://player.vimeo.com https://www.youtube.com https://www.youtube-nocookie.com https://*.hsforms.net ' +
    'https://*.hsforms.com https://*.hubspot.com https://*.elfsight.com https://*.myshopify.com',
  "form-action 'self' https://*.hsforms.com https://*.hubspot.com https://*.myshopify.com",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
].join('; ');

function withSecurityHeaders(res, host) {
  const out = new Response(res.body, res); // Response.redirect() and asset responses have immutable headers
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!out.headers.has(k)) out.headers.set(k, v);
  const type = out.headers.get('content-type') || '';
  if (type.includes('text/html') && !out.headers.has('Content-Security-Policy-Report-Only'))
    out.headers.set('Content-Security-Policy-Report-Only', CSP_REPORT_ONLY);
  return out;
}

// Every overyondrdev.com page needs a Yondr sign-in (Google, @overyondr.com only). overyondr.com itself (after
// cutover) stays public, so only these hosts are gated.
const SIGNIN_HOST = /(^|\.)overyondrdev\.com$/;

export default {
  async fetch(request, env) {
    return withSecurityHeaders(await handle(request, env), new URL(request.url).hostname);
  },
};

async function handle(request, env) {
  const url = new URL(request.url);
  const host = url.hostname;
  // The hub API's CORS preflight (other portals' Cmd+K) carries no cookie, so it is answered before the sign-in check;
  // it says only which origins may ask (https://*.overyondrdev.com), never anything about a person.
  if (request.method === 'OPTIONS' && PORTAL_HOSTS.has(host) && HUB_PATHS.has(url.pathname)) return hubPreflight(request);
  // The new home's preview address (13 Dec 2026): it is the home now. A redirect to / says nothing about anyone, so it is
  // answered before the sign-in (which then returns people to /, not to the old address).
  if (PORTAL_HOSTS.has(host) && url.pathname === '/home-next') return Response.redirect(new URL('/', url), 301);
  const user = await currentUser(request, env).catch(() => null); // DEV_EMAIL counts on localhost only
  if (SIGNIN_HOST.test(host) && !user) {
    // Pages go to the sign-in; the hub API answers 401 JSON (the page reloads, which signs in).
    if ((request.method === 'GET' || request.method === 'HEAD') && !HUB_PATHS.has(url.pathname) && url.pathname !== TOUR_PATH)
      return new Response(null, { status: 302, headers: { location: loginUrl(request), 'cache-control': 'no-store' } });
    return new Response(JSON.stringify({ error: 'Please sign in with your Yondr Google account.' }), {
      status: 401,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  // Brand type (scripts/shared/fonts.js): every 205TF file, to signed-in people only (owner's decision, 11 Dec 2026).
  // Signed out (overyondr.com after cutover) only V1's own Squarespace font URLs answer, from route() (LICENSED_FONTS).
  if (user && isYondrFont(url.pathname)) {
    const font = await serveFont(request, env, { signedIn: true });
    if (font) return font;
  }
  const res = await route(request, env, user);
  return withWidget(res, url);
}
