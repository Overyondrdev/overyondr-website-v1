// Checks the canonical brand-type files that every signed-in tool copies unchanged (handbook 13 "Brand type"):
// scripts/shared/yondr-type.css and scripts/shared/fonts.js. The stylesheet may only point at fonts the helper serves
// (and uses all of them); the helper serves only to a signed-in person, only known files, GET/HEAD, same-origin.
import { readFileSync } from 'node:fs';
import { YONDR_FONT_FILES, isYondrFont, serveFont } from './shared/fonts.js';

const problems = [];
const css = readFileSync(new URL('./shared/yondr-type.css', import.meta.url), 'utf8');
const used = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1].replace(/['"]/g, ''));
for (const u of used) if (!isYondrFont(u)) problems.push(`yondr-type.css loads ${u}, which fonts.js does not serve`);
for (const f of YONDR_FONT_FILES) if (!used.includes(f)) problems.push(`fonts.js serves ${f}, which yondr-type.css never loads`);
if (/https?:/i.test(css)) problems.push('yondr-type.css must load fonts from its own origin only (/fonts/…)');
for (const f of ['shared/yondr-type.css', 'shared/fonts.js']) {
  if (!readFileSync(new URL(`./${f}`, import.meta.url), 'utf8').includes(`Source of truth: overyondr-website-v1/scripts/${f}`))
    problems.push(`${f}: keep the "Source of truth" line (the copies are compared byte for byte)`);
}

// The helper's gate, against a stand-in bucket.
const font = YONDR_FONT_FILES[0];
const bucket = { get: async (key) => (key === font.slice(1) ? { httpEtag: '"e"', size: 3, body: new Blob(['abc']).stream() } : null) };
const env = { YONDR_FONTS: bucket };
const req = (path, method = 'GET') => new Request(`https://tool.overyondrdev.com${path}`, { method });
const expectNull = async (what, p) => { if ((await p) !== null) problems.push(`fonts.js: ${what} must not be served`); };
await expectNull('a signed-out request', serveFont(req(font), env, { signedIn: false }));
await expectNull('a request with no signedIn flag', serveFont(req(font), env));
await expectNull('an unknown path', serveFont(req('/fonts/other.woff2'), env, { signedIn: true }));
await expectNull('a POST', serveFont(req(font, 'POST'), env, { signedIn: true }));
await expectNull('a tool without the binding', serveFont(req(font), {}, { signedIn: true }));
const ok = await serveFont(req(font), env, { signedIn: true });
if (!ok || ok.status !== 200) problems.push('fonts.js: a signed-in GET of a known font must answer 200');
else {
  if (ok.headers.get('content-type') !== 'font/woff2') problems.push('fonts.js: content-type must be font/woff2');
  if (ok.headers.get('access-control-allow-origin')) problems.push('fonts.js: no CORS header (same-origin only)');
  if (ok.headers.get('cross-origin-resource-policy') !== 'same-origin') problems.push('fonts.js: Cross-Origin-Resource-Policy must be same-origin');
  if (!/^private,.*immutable/.test(ok.headers.get('cache-control') || '')) problems.push('fonts.js: cache-control must be private and immutable');
}

if (problems.length) {
  console.error('Brand type (scripts/shared):\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log(`OK: brand type, ${YONDR_FONT_FILES.length} font files, stylesheet and helper agree`);
