// Broken-link check for V1, run against the real Worker (npm run check:links, after npm run build).
//
// Why not linkinator on dist/ directly: the Worker resolves things a plain file server can't (the redirects in
// public/_redirects, the query-string pages in src/v1/site.json, /blog next to dist/blog/, trailing slashes), so a
// dist/ scan reported ~290 false positives (docs/OPERATIONS.md risk R14). Here every request goes through
// `wrangler dev`, exactly as a visitor's would, so only real breaks fail.
//
// - Starts at every built page and every query-string route, and follows links on the site (recursively).
// - Absolute links to the production host (https://www.overyondr.com/..., e.g. og:image) are checked against the
//   local Worker, which serves those paths at cutover.
// - Other sites are not checked: news sites block bots, and V1 must keep the same outbound links as Squarespace.
// - Local only: DEV_EMAIL (a fictional address) signs the crawler in, which the Worker honours on localhost only.
import { spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { createServer } from 'node:net';
import path from 'node:path';
import { LinkChecker } from 'linkinator';
import site from '../src/v1/site.json' with { type: 'json' };

// Links that are broken on the live Squarespace site too. V1 keeps them as Squarespace has them (visitors must see the
// same site); fix them on Squarespace or after cutover, then remove them here.
const KNOWN_BROKEN = new Set([
  // /arkansas, "Read the Article" button: the headline was pasted into the URL field on Squarespace.
  'https://Hope Public Schools to participate in phone-free study',
]);

// A free port, so the crawl never checks some other local server.
const PORT = await new Promise((resolve, reject) => {
  const srv = createServer().once('error', reject).listen(0, '127.0.0.1', () => {
    const { port } = srv.address();
    srv.close(() => resolve(port));
  });
});
const ORIGIN = `http://127.0.0.1:${PORT}`;
const DIST = 'dist';

async function pages(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await pages(p)));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

// dist/about.html -> /about, dist/index.html -> /. Skips the 404 page, the Dev Portal (other host) and __q/ (only
// reachable through its query-string URL, added below).
const urls = (await pages(DIST))
  .map((f) => '/' + path.relative(DIST, f).split(path.sep).join('/').replace(/\.html$/, ''))
  .filter((u) => !/^\/(404|portal|__q\/)/.test(u))
  .map((u) => ORIGIN + (u === '/index' ? '/' : u));
urls.push(...Object.keys(site.queryRoutes).map((u) => ORIGIN + u));

const wrangler = spawn(
  'npx',
  ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--local-upstream', `localhost:${PORT}`,
    '--var', 'DEV_EMAIL:link-check@overyondr.com', '--show-interactive-dev-session=false', '--log-level', 'warn'],
  { stdio: ['ignore', 'inherit', 'inherit'], detached: true },
);
const stop = () => { try { process.kill(-wrangler.pid, 'SIGTERM'); } catch {} };
process.on('exit', stop);
let exited = false;
wrangler.on('exit', () => { exited = true; });

let ready = false;
for (let i = 0; i < 120 && !ready && !exited; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  ready = await fetch(ORIGIN + '/robots.txt').then((r) => r.ok, () => false);
}
if (!ready) {
  console.error('wrangler dev did not start');
  process.exit(1);
}

const checker = new LinkChecker();
const result = await checker.check({
  path: urls,
  recurse: true,
  concurrency: 20,
  timeout: 30000,
  linksToSkip: async (link) => !link.startsWith(ORIGIN + '/'),
  urlRewriteExpressions: [{ pattern: /^https:\/\/(www\.)?overyondr\.com(?=\/|$)/, replacement: ORIGIN }],
});

const broken = result.links.filter((l) => l.state === 'BROKEN' && !KNOWN_BROKEN.has(l.url));
const known = result.links.filter((l) => l.state === 'BROKEN' && KNOWN_BROKEN.has(l.url));
for (const l of known) console.log(`known (broken on Squarespace too): ${l.url}  (on ${String(l.parent).replace(ORIGIN, '')})`);
for (const l of broken) console.log(`[${l.status}] ${l.url.replace(ORIGIN, '')}  (on ${String(l.parent).replace(ORIGIN, '')})`);
const checked = result.links.filter((l) => l.state !== 'SKIPPED').length;
console.log(`${checked} links checked from ${urls.length} start pages: ${broken.length} broken.`);
stop();
process.exit(broken.length ? 1 : 0);
