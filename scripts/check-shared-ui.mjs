// Checks the canonical UI kit every signed-in portal copies unchanged (handbook 13 "UI kit"): scripts/shared/
// yondr-ui.css, yondr-shell.js and yondr-avatar.js. Runs in `npm run build` (postbuild). Static rules (CSP-clean, brand
// palette only, two weights, approved values, every token defined) plus behaviour tests of the pure parts in Node.
import { readFileSync } from 'node:fs';

const problems = [];
const read = (f) => readFileSync(new URL(`./shared/${f}`, import.meta.url), 'utf8');
const css = read('yondr-ui.css');
const shellSrc = read('yondr-shell.js');
const avatarSrc = read('yondr-avatar.js');
const check = (ok, msg) => { if (!ok) problems.push(msg); };

for (const [f, src] of [['yondr-ui.css', css], ['yondr-shell.js', shellSrc], ['yondr-avatar.js', avatarSrc]])
  check(src.includes(`Source of truth: overyondr-website-v1/scripts/shared/${f}`), `${f}: keep the "Source of truth" line (the copies are compared byte for byte)`);

// ---------------------------------------------------------------- the stylesheet
const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
check(!/@import|url\(/i.test(body), 'yondr-ui.css: no @import or url() (the kit loads nothing; logos are <img> in the markup)');
check(!/https?:\/\//i.test(body), 'yondr-ui.css: no external hosts');
check(!/squarespace|sqspcdn/i.test(css), 'yondr-ui.css: no Squarespace hosts');
check(/prefers-reduced-motion:\s*reduce/.test(body), 'yondr-ui.css: must switch motion off under prefers-reduced-motion');
check(/color-scheme:\s*light dark/.test(body) && /:root\[data-theme=light\]/.test(body) && /:root\[data-theme=dark\]/.test(body), 'yondr-ui.css: light and dark via light-dark(), overridable with data-theme (as the Brand Schedule)');
// The approved values (owner, 12 Dec 2026).
for (const [what, re] of [
  ['page background #FCFDF8', /--y-bg:\s*light-dark\(#FCFDF8,/],
  ['sidebar surface #F7F9F1', /--y-side:\s*light-dark\(#F7F9F1,/],
  ['sidebar hairline #DCE3CD', /--y-side-line:\s*light-dark\(#DCE3CD,/],
  ['white search box', /--y-field:\s*light-dark\(#FFFFFF,/],
  ['card hairline #E1E6D5', /--y-hair:\s*light-dark\(#E1E6D5,/],
  ['ink #3B3F36', /--y-ink:\s*light-dark\(#3B3F36,/],
  ['secondary #62675A', /--y-sub:\s*light-dark\(#62675A,/],
  ['selected nav item: Lichen pill, dark text', /--y-select:\s*#DAFF6B;\s*--y-on-select:\s*#1C300B/],
  ['sidebar 248 px, rail 64 px', /--y-side-w:\s*248px;\s*--y-rail-w:\s*64px/],
]) check(re.test(body), `yondr-ui.css: ${what} (approved value) is missing or changed`);
// The sidebar list never squashes, and the phone drawer undoes the rail (handbook 13: the drawer bug of 12 Dec 2026).
check(/\.y-sb-nav\s*>\s*\*\s*\{\s*flex:\s*none;?\s*\}/.test(body), 'yondr-ui.css: .y-sb-nav > * must be flex: none (labels and items never squash)');
{
  const phone = (body.match(/@media \(max-width: 720px\) \{[\s\S]*?\n\}/g) || []).join('\n');
  check(/:root:not\(\.y-docked\):not\(\.y-peek\) \.y-sb-nav\s*\{[^}]*overflow-y:\s*auto/.test(phone), 'yondr-ui.css: in the phone drawer the list must scroll with the rail choice saved');
  check(/:root:not\(\.y-docked\):not\(\.y-peek\) \.y-sb-h\s*\{[^}]*overflow:\s*visible/.test(phone), 'yondr-ui.css: in the phone drawer the group labels must not be clipped with the rail choice saved');
}
check(/:root:not\(\.y-docked\):not\(\.y-peek\) \.y-sb\.y-sb-scroll \.y-sb-nav\s*\{[^}]*overflow-y:\s*auto/.test(body), 'yondr-ui.css: a tall rail (.y-sb-scroll) must scroll');
// Every token used is defined.
const defined = new Set([...body.matchAll(/(--y-[\w-]+)\s*:/g)].map((m) => m[1]));
for (const m of body.matchAll(/var\((--y-[\w-]+)/g)) check(defined.has(m[1]), `yondr-ui.css: var(${m[1]}) is never defined`);
// Two weights on screen: 400 (--y-w) and 600 (--y-w-strong); nothing heavier.
for (const m of body.matchAll(/font(?:-weight)?:\s*(\d{3})\b/g)) check(['400', '600'].includes(m[1]), `yondr-ui.css: font weight ${m[1]} (only 400 and 600)`);
check(!/\bbold\b/.test(body), 'yondr-ui.css: no bold (soft type)');
// Brand palette only: every colour is the palette, a tint of it, or a reviewed dark-mode / status value.
const PALETTE = new Set(`1C300B 2A4216 4F6B35 9DAE7E DAFF6B F4F9D1 D3D6C8 B9BDAA FCFDF8 141612 FFFFFF 1B1E18 F3F4EF 20241D E7ECDF 262A22
  EEF2E3 1D211A DCE3CD 2C3127 F7F9F1 171A14 2A2E25 1F231C E1E6D5 3A3F34 3B3F36 D9DCD1 2B3326 E6E8DE 62675A A3A898 A9BE8B E6FF99 F4F6EE
  EDFFB8 2F3A14 E4F7A6 DCE4CC 2A3323 CBD8B4 E6E8DE 2C2F28 4A4F42 C4C7BA 3B5227 245A10 B9F28F DFF5C9 1B3410 6B4E00 FFD36B FFF2C7 33290A
  A3311F FF9C8A FBE4DF 3A1A12 E3EAD2 20261C F1F8D9 222A14 C9D3B5`.split(/\s+/).filter(Boolean));
for (const m of body.matchAll(/#([0-9a-fA-F]{6})\b/g)) check(PALETTE.has(m[1].toUpperCase()), `yondr-ui.css: #${m[1]} is not in the brand palette list (scripts/check-shared-ui.mjs)`);
for (const m of body.matchAll(/#([0-9a-fA-F]{3})\b(?![0-9a-fA-F])/g)) problems.push(`yondr-ui.css: write colours as six digits (#${m[1]})`);
// The documented components and states (handbook 13 "UI kit").
for (const cls of ['y-shell', 'y-sb', 'y-sb-i', 'y-sb-cnt', 'y-sb-pin', 'y-sb-close', 'y-mbar', 'y-band', 'y-card', 'y-chip', 'y-chip--lichen', 'y-chip--sage',
  'y-chip--stone', 'y-chip--warn', 'y-chip--bad', 'y-btn', 'y-btn--primary', 'y-btn--quiet', 'y-tabs', 'y-tab', 'y-seg', 'y-panel', 'y-scrim', 'y-tip', 'y-tour',
  'y-empty', 'y-av', 'y-av--xs', 'y-av--sm', 'y-av--md', 'y-av--lg', 'y-av-img', 'y-sq', 'y-edge', 'y-h1', 'y-h2', 'y-eyebrow', 'y-input', 'y-search'])
  check(new RegExp(`\\.${cls}(?![\\w-])`).test(body), `yondr-ui.css: .${cls} is missing`);
check(/:root:not\(\.y-docked\) \.y-shell \{ grid-template-columns: var\(--y-rail-w\)/.test(body) && /:root\.y-drawer-open/.test(body), 'yondr-ui.css: the rail (the default, unless docked) and drawer states are missing');
// The sidebar (owner, 13 Dec 2026): the rail by default; a peek floats over the page (its grid track stays the rail's),
// with a soft shadow; pinned = docked; motion 160–200 ms ease-out, off under reduced motion.
const peekRule = (body.match(/:root\.y-peek:not\(\.y-docked\) \.y-sb \{[^}]*\}/) || [''])[0];
check(/width: var\(--y-side-w\)/.test(peekRule) && /box-shadow/.test(peekRule) && /z-index/.test(peekRule), 'yondr-ui.css: the peek floats at full width with a shadow, above the page');
check(!/:root\.y-peek[^{]*\.y-shell/.test(body), 'yondr-ui.css: a peek must never change the page grid (no layout shift)');
check(/@media \(min-width: 721px\) \{\s*:root:not\(\.y-docked\) \.y-sb \{ width: var\(--y-rail-w\); \}\s*:root\.y-peek/.test(body), 'yondr-ui.css: the peek is desktop only (the phone drawer is unchanged)');
check(/width \.18s cubic-bezier\(\.2, \.7, \.2, 1\)/.test(body), 'yondr-ui.css: the peek widens in 180 ms, ease-out');
check(/:root:not\(\.y-docked\):not\(\.y-peek\) \.y-sb \[data-y-tip\]:is\(:hover, :focus-visible\)::after/.test(body), 'yondr-ui.css: rail tooltips only when not peeking');
check(/:root\.y-rail-only \.y-sb-pin \{ display: none; \}/.test(body), 'yondr-ui.css: no pin where the page stays the rail');

// ---------------------------------------------------------------- the scripts: CSP-clean, no outside hosts
for (const [f, src] of [['yondr-shell.js', shellSrc], ['yondr-avatar.js', avatarSrc]]) {
  check(!/\beval\(|new Function|document\.write|setAttribute\(\s*['"]style|\.style\.|\sstyle=|\bon(click|load|error)=/i.test(src), `${f}: CSP-clean (no eval, inline styles or inline handlers)`);
  check(!/^\s*import\s|\brequire\(|\bimport\(/m.test(src), `${f}: no dependencies`);
  for (const m of src.matchAll(/https?:\/\/[^\s'"`)<]+/g))
    check(/^https:\/\/(auth\.overyondrdev\.com|overyondrdev\.com\/|\*\.overyondrdev\.com|lh3\.googleusercontent\.com)/.test(m[0]), `${f}: unexpected host ${m[0]}`);
}
check(/referrerpolicy="no-referrer"/.test(avatarSrc) && /loading="lazy"/.test(avatarSrc) && /alt=""/.test(avatarSrc), 'yondr-avatar.js: photos load with no referrer, lazily, alt=""');
check(/credentials:\s*'include'/.test(avatarSrc), 'yondr-avatar.js: the photos API needs the session cookie (credentials: include)');

// ---------------------------------------------------------------- behaviour (pure parts, in Node)
delete globalThis.YondrShell; delete globalThis.YondrAvatar;
await import(new URL('./shared/yondr-avatar.js', import.meta.url));
await import(new URL('./shared/yondr-shell.js', import.meta.url));
const A = globalThis.YondrAvatar, S = globalThis.YondrShell;
check(A && S, 'the kit scripts must set globalThis.YondrAvatar and globalThis.YondrShell');
const eq = (got, want, what) => check(got === want, `${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);

eq(A.initials('Sam Rivers', 'x@overyondr.com'), 'SR', 'initials from a name');
eq(A.initials('Ana María de la Cruz', ''), 'AC', 'initials: first and last name');
eq(A.initials('Robin (Ops)', ''), 'R', 'initials: one name gives one letter, notes in brackets ignored');
eq(A.initials('', 'sam.rivers@overyondr.com'), 'SR', 'initials from the email (dot)');
eq(A.initials('', 'sam_rivers@overyondr.com'), 'SR', 'initials from the email (underscore)');
eq(A.initials('', 'sam@overyondr.com'), 'S', 'initials from a one-word email');
eq(A.initials('', 'élodie.ñúñez@overyondr.com'), 'ÉÑ', 'initials keep accented letters');
eq(A.initials('', ''), '?', 'initials of nobody');
const t1 = A.tint('Sam.Rivers@overyondr.com');
eq(A.tint('sam.rivers@overyondr.com '), t1, 'tint: case and spaces do not change the colour');
check(t1 >= 0 && t1 < 6, 'tint is 0–5');
const spread = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'].map((x) => A.tint(`${x}.person@overyondr.com`)));
check(spread.size >= 4, 'tint: different people get different colours');
eq(A.safePhoto('https://lh3.googleusercontent.com/a/x=s96-c'), 'https://lh3.googleusercontent.com/a/x=s96-c', 'a Google photo is allowed');
for (const bad of ['http://lh3.googleusercontent.com/a', 'https://evil.example/a.png', 'https://lh3.googleusercontent.com.evil.example/a', 'javascript:alert(1)', ''])
  eq(A.safePhoto(bad), '', `photo ${bad || '(empty)'} is refused`);

A._reset();
let h = A.html('pat.kim@overyondr.com', { name: '<script>x</script>', size: 'sm' });
check(!h.includes('<script>') && h.includes('&lt;script&gt;'), 'avatar markup escapes names');
check(h.includes('aria-hidden="true"') && h.includes('y-av--sm') && !h.includes('<img'), 'avatar without a photo: initials, hidden next to a name');
// load(): one call each to the photos and directory APIs, with the cookie; the directory name wins; bad photos dropped.
const calls = [];
const fake = async (url, init) => {
  calls.push({ url, init });
  if (url.endsWith('/api/people/photos')) return Response.json({ photos: { 'pat.kim@overyondr.com': 'https://lh3.googleusercontent.com/a/pk', 'eve@overyondr.com': 'https://evil.example/e.png' } });
  return Response.json({ people: [{ email: 'pat.kim@overyondr.com', name: 'Patricia Kim-Lowe', photo: '' }, { email: 'jo@overyondr.com', name: 'Jo Bloggs', photo: 'https://lh3.googleusercontent.com/a/jo' }] });
};
const got = await A.load({ fetchFn: fake });
eq(calls.length, 2, 'load() makes two calls');
check(calls.every((c) => c.init.credentials === 'include' && c.url.startsWith('https://auth.overyondrdev.com/api/people')), 'load() asks auth.overyondrdev.com with credentials');
eq(got.photos, 2, 'load(): Google photos only (the directory photo fills a gap)');
h = A.html('pat.kim@overyondr.com', { label: 'Pat', size: 'lg' });
check(h.includes('role="img" aria-label="Pat"') && h.includes('referrerpolicy="no-referrer"') && h.includes('loading="lazy"') && h.includes('alt=""') && h.includes('has-photo'),
  'avatar with a photo: role=img with a label when it stands alone, no referrer, lazy, alt=""');
check(h.includes('>PL<'), 'avatar initials come from the directory name (Patricia Kim-Lowe -> PL)');
check(!A.html('eve@overyondr.com').includes('<img'), 'a non-Google photo address is never shown');
A._reset();
const r401 = await A.load({ fetchFn: async () => new Response('{"error":"sign in"}', { status: 401 }) });
eq(r401.photos, 0, 'signed out (401): initials for everyone, no error');
A._reset();
await A.load({ fetchFn: async () => { throw new Error('offline'); } });
check(!A.html('pat.kim@overyondr.com').includes('<img'), 'offline: initials, no error');

// Shell markup contract.
const cfg = {
  tool: 'Requests', home: '/', logo: { light: '/brand/yondr-dark-green.svg', dark: '/brand/yondr-off-white.svg' },
  search: { label: 'Search', kbd: '/' }, action: { label: 'New request', icon: 'plus', href: '/new' },
  groups: [{ items: [{ id: 'home', label: 'Home', icon: 'home', href: '/' }, { id: 'ap', label: 'Approvals', icon: 'approve', href: 'javascript:alert(1)', count: 2, countLabel: '2 to approve' }] },
    { label: 'Projects', items: [{ id: 'p', label: 'Pouch <3>', color: 'moss', href: '/p' }, { id: 'bad', label: 'Bad colour', color: 'red;x', href: '/q' }] }],
  foot: [{ id: 'tour', label: 'Tour', icon: 'help' }], me: { email: 'Sam.Rivers@overyondr.com', name: 'Sam Rivers', role: 'Sales' }, active: 'home',
};
const sb = S.sidebarHTML(cfg, { rail: false });
check(/data-y-id="home"[^>]*aria-current="page"/.test(sb), 'shell: the active item has aria-current="page"');
check(!sb.includes('javascript:'), 'shell: unsafe links are neutralised');
check(sb.includes('Pouch &lt;3&gt;') && !sb.includes('<3>'), 'shell: labels are escaped');
check(sb.includes('class="y-sb-cnt" aria-hidden="true">2</span><span class="y-vh">, 2 to approve</span>'), 'shell: counts carry a spoken label');
check(sb.includes('data-y-tip="Approvals · 2 to approve"'), 'shell: rail tooltips include the count');
check(sb.includes('data-c="moss"') && !sb.includes('red;x'), 'shell: project colours from the palette only');
check(/class="y-sb-pin" aria-controls="y-sidebar" aria-pressed="false" aria-label="Keep the sidebar open"/.test(sb), 'shell: the pin button has aria-controls, aria-pressed and a name');
check(/class="y-sb-pin"[^>]*aria-pressed="true"/.test(S.sidebarHTML(cfg, { pinned: true })), 'shell: pinned -> aria-pressed="true"');
check(sb.indexOf('y-sb-pin') < sb.indexOf('y-sb-nav'), 'shell: the pin sits at the top of the sidebar');
check(!sb.includes('y-sb-toggle'), 'shell: no bottom collapse button (the pin replaces it)');
// The sidebar's states (pure): the rail unless pinned; never docked below 1024 px or where the page asks; phones: drawer.
const L = S.layout;
eq(JSON.stringify(L({})), JSON.stringify({ docked: false, canPeek: true }), 'layout: the rail by default, peek allowed');
eq(L({ pinned: true }).docked, true, 'layout: pinned docks');
eq(L({ pinned: true, narrow: true }).docked, false, 'layout: below 1024 px always the rail');
eq(L({ pinned: true, railOnly: true }).docked, false, 'layout: data-sidebar="rail" keeps the rail even when pinned');
eq(L({ pinned: true, railOnly: true }).canPeek, true, 'layout: a rail-only page can still peek');
eq(JSON.stringify(L({ phone: true, pinned: true })), JSON.stringify({ docked: false, canPeek: false }), 'layout: phones: the drawer, no peek');
eq(S.PEEK_DELAY, 500, 'the peek delay (owner: half a second), one constant');
check(/root\.localStorage\.getItem\(LAST\) === '1'/.test(shellSrc) && /classList\.add\('y-docked'\)/.test(shellSrc), 'shell: a pinned sidebar is applied before first paint (no open-then-close)');
check(sb.includes('data-y-av="sam.rivers@overyondr.com"'), 'shell: the signed-in person gets an avatar');
check(sb.includes('aria-label="Yondr Dev Portal — all portals"'), 'shell: the logo goes to all portals');
check(/<nav class="y-sb-nav" aria-label="Requests sections">/.test(sb), 'shell: the nav is labelled');
check(/class="y-mbar-menu" aria-controls="y-sidebar" aria-expanded="false" aria-label="Menu"/.test(S.mbarHTML(cfg).replace('y-btn y-btn--icon y-btn--sm ', '')), 'shell: the phone menu button');
check(!S.personKey('sam.rivers@overyondr.com').includes('sam'), 'shell: the remembered choice is not stored under the email');
eq(S.personKey('A@overyondr.com'), S.personKey('a@overyondr.com'), 'shell: one choice per person');
eq(S.safeHref('//evil.example'), '#', 'shell: protocol-relative links refused');
// The portal's icon tile beside its name (toolIcon), only when yondr-icons.js is loaded; plain name otherwise.
check(!S.sidebarHTML({ ...cfg, toolIcon: 'requests' }).includes('y-ptile') || !!globalThis.YondrIcons, 'shell: no tile without yondr-icons.js');
await import(new URL('./shared/yondr-icons.js', import.meta.url));
const withIcon = S.sidebarHTML({ ...cfg, toolIcon: 'requests' });
check(/<a class="y-sb-tool y-sb-tool--ic" href="\/"><span class="y-ptile y-ptile--xs" data-p="requests" aria-hidden="true">.*<\/span><span>Requests<\/span><\/a>/.test(withIcon), 'shell: toolIcon puts the portal tile beside the name');
check(S.mbarHTML({ ...cfg, toolIcon: 'requests' }).includes('y-sb-tool--ic'), 'shell: the phone menu bar shows the tile too');
check(S.sidebarHTML({ ...cfg, toolIcon: 'nope' }).includes('<a class="y-sb-tool" href="/">Requests</a>'), 'shell: an unknown toolIcon falls back to the name');
check(/\.y-sb-tool--ic \{[^}]*display: inline-flex/.test(css), 'yondr-ui.css: the tool name with its tile sits in a row');

if (problems.length) {
  console.error('UI kit (scripts/shared):\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log(`OK: UI kit, yondr-ui.css (${defined.size} tokens), yondr-shell.js and yondr-avatar.js`);
