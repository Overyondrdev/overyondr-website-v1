# 13 · Yondr UI: one look for every portal

**One shared set of design tokens and component rules for every signed-in tool on overyondrdev.com**: the Dev Portal
(home and Website Review), Marketing Requests, Ad Campaigns, Asset Library, Christmas Card Request, the Feedback
dashboard and widget, and Yondr Ops. It sits on top of the **Yondr Brand Guidelines v1.0** (type: **Exposure + Milling from 205TF**, see
[Brand type](#brand-type-exposure-and-milling); Dark Green / Lichen / Off-White) and turns them into exact values, so a header, a button, a filter bar, a dialog or a
toast looks and behaves the same whichever tool you are in.

Agreed with the owner in December 2026 ("one look across every portal"). The **Ad Campaigns filter bar** is the model
for filters.

**Every agent changing a portal's UI follows this chapter.** If you need something it doesn't cover, add it here in
the same pull request (in this repository), then use it.

## How it is shared

- **The UI kit** (owner's decision, 12 Dec 2026: the warm "A" look and the collapsible sidebar across the portals,
  except Christmas Cards and the Brand Schedule; [10](10-decisions-log.md)): three files, canonical in this repository
  (`scripts/shared/yondr-ui.css`, `yondr-shell.js`, `yondr-avatar.js`), copied **unchanged** into each portal and
  compared byte for byte in its CI, like `yondr-type.css`. See [UI kit](#ui-kit-the-warm-a-look-the-sidebar-and-avatars).
  Everything in it is prefixed (`--y-*`, `.y-*`), so a portal moves over screen by screen without clashes.
- Until a portal has moved over, **it keeps its own CSS** with the same values and class behaviour as written out
  below. Each tool's stylesheet has a comment `Yondr UI (… 13-design-system.md)` next to its tokens. Class names differ
  between repositories (table at the end); the look and behaviour don't.
- Keep each tool's identity: its own name in the sidebar's tool label, its own header band, its own content. Sidebar,
  buttons, inputs, filters, tabs, dialogs, toasts and focus rings match.

## Tokens

The values below are the shared base. **Portals on the UI kit use its warm A tokens** (page `#FCFDF8`, ink `#3B3F36`,
secondary `#62675A`, card hairline `#E1E6D5`, …; [UI kit](#ui-kit-the-warm-a-look-the-sidebar-and-avatars)), which
replace these where they differ.

| Token | Value | Use |
| --- | --- | --- |
| forest | `#1C300B` | Primary buttons, headings, focus ring, side-nav background |
| forest-deep | `#2A4216` | Hover on forest |
| ink | `#1E1E1E` | Body text |
| moss | `#4F6B35` | Secondary text, labels and eyebrows on light surfaces (≥ 4.5:1 on paper) |
| sage | `#9DAE7E` | Labels on forest only; decoration. **Never text on light surfaces** (fails contrast) |
| lichen | `#DAFF6B` | Accent button, active item and focus ring on forest, input focus halo |
| off-white | `#F4F9D1` | Text on forest |
| paper | `#FAFBF7` | Page background, header background |
| white | `#FFFFFF` | Cards, controls |
| mist | `#E7ECDF` | Hairlines (header border, card border), hover fills, counts |
| stone | `#D3D6C8` | Control borders (buttons, inputs, chips, selects) |
| danger | `#A3311F` on `#FBE4DF` | Destructive buttons and error text |
| warn / ok | `#6B4E00` on `#FFF2C7` / `#245A10` on `#DFF5C9` | Status pills, banners |

| Measure | Value |
| --- | --- |
| **Control height** | **40 px**: buttons, inputs, selects, filter chips, search fields, header buttons, icon buttons. Small: 36 px. Large (hero CTAs, the widget's Send): 48 px |
| Radii | Controls (inputs, selects): 10 px · cards: 16 px · dialogs: 20 px · buttons, chips, search fields, pills: 999 px |
| Borders | Controls: 1.5 px stone · header bottom and cards: 1 px (mist or stone) |
| Spacing | 4 · 8 · 12 · 16 · 24 · 32 · 48 px. Page gutter 24 px (16 px on phones) |
| Type | **[Brand type](#brand-type-exposure-and-milling)** (`yondr-type.css`): page titles H1 Exposure [-20] (`var(--font-display)`, `--weight-h1`, `--track-h1`; `clamp(2rem, 4vw, 3rem)`); section titles and card titles H2 Milling Triplex 1.5mm (`--font-h2`, `--weight-h2`; 24–28 px); text Milling Triplex 1mm 16/1.5 (`--font-text`; bold = 1.5mm); small 14 px; buttons Exposure [-50] 15 px (`--font-button`, `--weight-button`); eyebrows and the header's tool label Exposure [-50] 13 px uppercase, `--track-eyebrow`, moss; table headers and filter labels stay Milling 1.5mm 12 px uppercase with `.08–.14em`. Tools not yet moved over still use Fraunces 500 / Inter Tight until their rollout |
| Motion | 0.2 s `cubic-bezier(.2, .7, .2, 1)`; rise-in 0.7 s; nothing loops. `prefers-reduced-motion: reduce` turns all of it off |

## Brand type (Exposure and Milling)

**Every signed-in tool and preview is set in the brand fonts, Exposure and Milling from 205TF** (owner's decision,
11 Dec 2026, [10](10-decisions-log.md)). The **Asset Library** is the reference rollout; every other tool follows the
recipe below, one pull request per repository.

**The hierarchy** (Yondr Brand Guidelines, Typography: Type Hierarchy):

| Level | Font | Token / class |
| --- | --- | --- |
| 00 Logo | Always the official logo files, never typeset | (an `<img>` of the wordmark) |
| 01 H1 | Exposure [-20] (the "-20" names the style; normal tracking) | `--font-display` + `--weight-h1` (400) + `--track-h1`; `.yt-h1` |
| 02 H2 | Milling Triplex 1.5mm | `--font-h2` + `--weight-h2` (700); `.yt-h2` |
| 03 Sub head / eyebrow | Exposure [-50] (the "-50" names the style; normal tracking), uppercase | `--font-display` + `--weight-eyebrow` (700) + `--track-eyebrow`; `.yt-eyebrow` |
| 04 Body | Milling Triplex 1mm (bold = Triplex 1.5mm) | `--font-text` + `--weight-body` (400), `--weight-strong` (700); `.yt-body` |
| Buttons | Exposure [-50] (the guideline's "Learn More" on Lichen) | `--font-button` + `--weight-button` (700); `.yt-button` |

**How the weights map.** One family per typeface; the CSS weight picks the 205TF style, so nothing is ever faux-bold:
`'Yondr Exposure'` 100–449 = [-20], 450–549 = [-30], 550–900 = [-50] (each with its italic); `'Yondr Milling'`
100–549 = Triplex 1mm (+ italic), 550–749 = Triplex 1.5mm, 750–900 = Triplex 2.5mm. So in a tool's CSS, `font-weight:
600` or `700` on body text is Milling 1.5mm, and on Exposure it is [-50]. Fallbacks are Times New Roman and Arial
scaled to the 205TF metrics (`size-adjust`, ascent/descent overrides), so text hardly moves when the fonts arrive
(`font-display: swap`).

**The files in R2** (private bucket `yondr-v1-licensed-fonts`, key = the path without its leading slash; the supplied
205TF web files, never converted): Exposure [-20], [-30], [-50] and their italics; Milling Triplex 1mm, 1mm italic,
1.5mm, 2.5mm. There is **no Milling bold beyond the Triplex weights and no 1.5mm / 2.5mm italic** (the browser slants
or emboldens the 1mm italic there). Names and hashes: `YONDR_FONT_FILES` in `scripts/shared/fonts.js`. To add or
replace a file: upload the supplied woff2 to the bucket under a new hashed name, then change `fonts.js` and
`yondr-type.css` here (`npm run build` checks they agree), then copy both to every tool.

**The limits (owner's, still in force):** font files **never in any repository** (all are public; each tool's check
fails on a 205TF font file); served **only behind the tool's own sign-in, same-origin** (no CORS,
`Cross-Origin-Resource-Policy: same-origin`, `private` caching); **never on a public page** (the Christmas card's
public `/holiday` keeps Fraunces and Inter Tight; auth's sign-in pages are signed out, so they keep theirs too; the
future public overyondr.com is out of scope); **never offered as a download** (the Asset Library shows the hierarchy,
not the files). Emails can't load them: keep the old names with system fallbacks there.

**Where it is in use.** Asset Library (reference); the **Dev Portal** pages (overyondr-website-v1: `Portal.astro`
loads `/css/yondr-type.css`, which the build copies from `scripts/shared/`; the Worker imports `scripts/shared/fonts.js`
directly and serves every brand file to signed-in people, binding `YONDR_FONTS`; the V1 Squarespace replica pages are
unchanged); the **V2** and **V3** previews (copies of both files, binding `YONDR_FONTS`; V2's future public pages get no
fonts, its Worker serves them only to a signed-in person). The **people picker** (`auth.overyondrdev.com/people-picker.js`)
uses the host page's `--font-text`, so it is Milling in every tool that has moved over. **Kept on the open fonts on
purpose:** yondr-auth's sign-in, signed-out and message pages (everyone who sees them is signed out, so they keep Fraunces
and Inter Tight from Google Fonts), the Christmas card's public `/holiday`, emails, and the feedback widget's Shadow DOM.

### Rollout recipe (one tool)

The canonical files are **overyondr-website-v1 `scripts/shared/yondr-type.css`** and **`scripts/shared/fonts.js`**
(like `scripts/layout.mjs` and `auth/src/session.js`). Copy them **unchanged**; change them only here first.

1. **Copy the two files**: `scripts/shared/fonts.js` → the tool's Worker source as `yondr-fonts.js` (next to its
   `yondr-session.js`); `scripts/shared/yondr-type.css` → the tool's public/static files as `yondr-type.css`.
   Make sure the bundler serves it (Asset Library: `APP_FILE` in `src/index.js`; tools with a `TYPES` map need `css`).
2. **Bind the bucket** in production **and** staging, read only in use:
   `{ "binding": "YONDR_FONTS", "bucket_name": "yondr-v1-licensed-fonts" }` in `r2_buckets` (TOML: `[[r2_buckets]]`).
   Staging guard rails that forbid sharing a production bucket need one exception: exactly this binding and bucket
   (Asset Library `scripts/staging-rules.mjs`, `SHARED_FONTS`). Never write or delete in it.
3. **Serve `/fonts/*` after the sign-in check**, before the app's catch-all route:
   `if (path.startsWith('/fonts/')) return (await serveFont(request, env, { signedIn: !!user })) || notFound();`
   Signed out, the normal sign-in redirect must answer first. For Workers with static assets, the route needs
   `run_worker_first` (or the `/fonts/*` pattern in it) so the Worker, not the assets binding, answers.
4. **Load the stylesheet first**: `<link rel="stylesheet" href="/yondr-type.css">` before the tool's own CSS
   (cache-busted the way the tool does it), and preload the two faces every page needs:
   `<link rel="preload" href="/fonts/205tf-milling-triplex1mm-98ffbd27.woff2" as="font" type="font/woff2" crossorigin>`
   and Exposure [-20] (`/fonts/205tf-exposure-20-61ae5f52.woff2`). Drop the old Fraunces / Inter Tight `@font-face`
   rules and preloads from the app (keep OFL files a tool still offers or seeds).
5. **Map the tool's tokens** (each tool keeps its own CSS): point its display/text variables at `var(--font-display)` /
   `var(--font-text)`; h1 = `--weight-h1` + `--track-h1`; h2/h3 and card titles = `--font-h2` + `--weight-h2`;
   eyebrows and the header tool label = Exposure `--weight-eyebrow`, `--track-eyebrow`, uppercase (13 px); buttons =
   `--font-button` + `--weight-button`; replace hard-coded `font-weight: 500` display text (it would pick Exposure
   [-30]). Shadow DOM (the feedback widget) loads fonts from its own origin, so it is a separate decision: leave it.
6. **CSP**: fonts are same-origin, so `font-src 'self'` covers them (keep other font hosts a tool already needs, e.g.
   the feedback widget's). No new hosts.
7. **Checks**: add to the tool's CI the byte-for-byte compare (curl both files from
   `raw.githubusercontent.com/Overyondrdev/overyondr-website-v1/main/scripts/shared/` and `cmp`, as for the session
   copy; asset-library `.github/workflows/ci.yml`), a repo check that fails on any 205TF font file
   (`/(milling|205tf|exposure)[^/]*\.(otf|ttf|woff2?|eot)$/i`; asset-library `scripts/check.mjs` §8) and a Worker test:
   signed in → 200 `font/woff2`, no CORS header, `same-origin`; signed out → the sign-in redirect; unknown file → 404
   (asset-library `test/fonts.test.js`). CODEOWNERS reviews the CI change. Auto-fix: ask the owner to add
   `yondr-fonts.js` and `yondr-type.css` to `FORBIDDEN` in the tool's two auto-fix workflows (owner-reviewed files).
8. **Look at it**: the layout check (`layout.mjs`) at 375, 768 and 1280 px, plus screenshots before and after.
   Milling runs about 17 % wider than Inter Tight at the same size (Exposure is as wide as Fraunces), so watch nav
   rows, chips and buttons for wrapping. Locally, put the woff2 files into the tool's **local** bucket (`npx wrangler r2 object put
   yondr-v1-licensed-fonts/fonts/<name> --local --file …`; `.wrangler/` is git-ignored), or you see the fallbacks.
9. **Ship as usual**: staging first and its e2e, PR, merge, deploy, then deploy `main` to staging again; check
   `/fonts/<a file>` signed out (redirect) and signed in (200) on the live host.

## UI kit: the warm A look, the sidebar and avatars

**Owner, 12 Dec 2026:** *"Implement this across all of the portals except the Christmas Card and Schedule; those two
are fine as they are. Make sure to also implement everyone's Google avatar in the system. If they don't have one in the
Google system, then use their first and last initials."* "This" is the approved mockup set (warm level **A**, the light
collapsible sidebar). In scope: Marketing Requests, Yondr Tasks, Asset Library, Ad Library, the Feedback admin (not the
widget), Yondr Ops (dashboard and staff status page) and the Dev Portal pages. Out of scope: Christmas Cards, the Brand
Schedule, the websites (V1 replica, V2, V3) and the sign-in pages.

**See it:** <https://overyondrdev.com/design> (signed in): every component, light and dark, with the real sidebar
(`public/portal-design.html`, `public/js/design-demo.js`).

### The look (values are tokens in `yondr-ui.css`)

| | Light | Notes |
| --- | --- | --- |
| Page | `#FCFDF8` (`--y-bg`) | Dark: `#141612`, the Brand Schedule's dark palette is the reference for dark mode |
| Sidebar | `#F7F9F1` (`--y-side`), hairline `#DCE3CD`, **white** search box | Never solid green |
| Cards | white, hairline `#E1E6D5` (`--y-hair`), soft shadow (`--y-lift`), radius 16 px | |
| Header band | Mist `#EEF2E3` (`.y-band`; `--sage`, `--lichen` warm variants) | Page title area; cards may overlap its lower edge (`.y-overlap`) |
| Selected nav item | **Lichen pill, dark text** (`--y-select`) | In both themes |
| Primary button | solid Dark Green, off-white text (Lichen in dark) | One per screen; secondary (outlined) and quiet (no border) for the rest |
| Type | Milling 1 mm **regular** in ink `#3B3F36`, secondary `#62675A`; H1 Exposure [-20]; eyebrows 11.5 px, `.12em`, uppercase, secondary colour | **At most two weights**: 400, and 600 only for tiny counts and initials. No heavy bold |
| Colour | Brand palette only: tinted status chips (`.y-chip--lichen/sage/stone/warn/bad/ok/live`), coloured squares, edges and icon tiles (`data-c="moss|forest|lichen|sage|stone|offwhite"`) | `check-shared-ui.mjs` fails on any other hex |
| Text | **Little text on screen**: labels, not sentences; help goes in the tour or tooltips | |

Light and dark use `light-dark()` exactly as the Brand Schedule: the device's setting, or `data-theme="light|dark"` on
`<html>`. **A portal whose own CSS has no dark mode yet sets `<html data-theme="light">`** until it does.

### The files

| File (`scripts/shared/` here) | What | Copy to |
| --- | --- | --- |
| `yondr-ui.css` | Tokens (light and dark), shell layout, sidebar (expanded, rail, drawer), header band, card, chips, buttons, tabs, segmented control, side panel, tooltip, tour card, empty state, avatar, inputs, type scale on `yondr-type.css` | the portal's public files, loaded after `yondr-type.css` and before its own CSS |
| `yondr-shell.js` | Renders and wires the sidebar from a config (`YondrShell.mount`), or wires a portal's own sidebar markup (`YondrShell.wire`); icon set (`YondrShell.icon`); `toolIcon` puts the portal's tile beside its name | public files |
| `yondr-avatar.js` | Google photo or initials on a brand tint (`YondrAvatar.html/el/paint/load`) | public files |
| `yondr-icons.js`, `yondr-icons.css` | The portal icon map and tile colours ([Portal icons](#portal-icons)) | public files, loaded before `yondr-shell.js` |
| `yondr-tour.js`, `yondr-tour.css` | The one tour every portal uses ([Tours](#tours)); self-contained, so the Brand Schedule and Christmas Cards vendor them too | public files |

All three are dependency-free and CSP-clean (no inline styles or scripts; no `eval`), and work as a classic `<script>`
or an ES-module import (they set `globalThis.YondrShell` / `YondrAvatar`). `npm run build` here runs
`scripts/check-shared-ui.mjs`: approved values, brand palette only, two weights, every token defined, reduced motion,
CSP rules, and behaviour tests (initials, tints, photo filtering, the photos API call, sidebar markup and escaping).
Change them **here first**, then copy unchanged.

### The sidebar: behaviour and markup contract

**Live since 13 Dec 2026** in every portal on the kit (with the tours).

**Owner, 13 Dec 2026:** *"I don't think it should always be open unless people specifically want that. There is a reason
to have it closed, and sometimes the user will want it open, but the logic can't be distracting or get in the way of
the UI."*

- **Default: the rail** (64 px; icons only; labels become tooltips but stay in the accessible name; counts become Lichen
  dots), for everyone, unless the person pinned it open. The CSS default is the rail, so nothing opens late.
- **Peek:** rest the pointer on the rail for **500 ms** (`YondrShell.PEEK_DELAY`, the one constant; a portal can pass
  `peekDelay`), or move keyboard focus into it, and it floats open at 248 px **over** the page with a soft shadow. The
  page never moves (its grid track stays 64 px: no layout shift). Every pointer move restarts the wait, so crossing the
  rail, or sliding along it, never opens it. It closes **300 ms** after the pointer leaves, when focus leaves, or on
  Escape. It never peeks during a drag (a button held, an HTML drag, or `y-dragging` on `<html>`), or while a dialog,
  a bottom sheet (`aria-modal`) or the tour is open. Rail tooltips show only when it isn't peeking.
- **Pin:** the pin button at the top of the open sidebar (`.y-sb-pin`, `aria-pressed`, "Keep the sidebar open")
  docks it at 248 px, pushing the page; unpin returns to the rail. **`[`** toggles the pin (not while typing). The choice
  is **remembered per person** in localStorage (`yondr-ui.pin.<hash of the email>`; any storage failure ignored), per
  portal (each portal is its own origin). The last choice in this browser (`yondr-ui.pin.last`) is applied when
  `yondr-shell.js` runs, before the shell is drawn; motion only starts from the second frame (`y-shell-ready`).
- **Header:** in the open sidebar (pinned or peeking) the tool's name sits beside the logo in its own case at 13 px,
  not in eyebrow caps, so "Requests" or "Ad library" fits; a longer name wraps to a second line rather than being cut
  ("REQUES…" before, 13 Dec 2026). The phone menu bar keeps the caps.
- **Wide canvases stay the rail**, even pinned: `data-sidebar="rail"` on `<html>`, `<body>` or `.y-shell` (it may change
  while the page is open; a single-page app sets it per view). Today: Tasks boards and timelines, the Asset Library's
  asset pages (the review viewer). Below **1024 px** it is always the rail (no pin button there).
- Classes on `<html>`: `y-docked` (pinned and allowed), `y-rail` (not docked; older portal code reads it), `y-peek`,
  `y-rail-only`, `y-drawer-open`. API: `shell.pin(bool?)`, `isPinned()`, `peek(bool)`, `isPeeking()`,
  `setRailOnly(bool)`; `collapse()`/`isCollapsed()` still work (collapse = unpin). `YondrShell.layout(state)` is the
  pure rule. `npm run check:shell` (a global Playwright, not in CI) tests hover intent, no layout shift, the grace,
  Escape, keyboard focus, drag, dialogs, the pin across reloads, rail-only pages, narrow screens and the phone drawer.
- **Phones (≤ 720 px):** a slim top bar (`.y-mbar`: menu button, logo, tool label) and a **slide-over drawer**: focus
  moves into it, Tab stays inside, Escape or the scrim closes it, focus returns to the menu button, the page behind is
  `inert`. Labels always show in the drawer, and its list scrolls, whatever the saved rail choice.
- **Long lists:** items and group labels never shrink; the expanded list and the drawer scroll. The rail lets its list
  overflow for the tooltips, so a portal whose rail can be taller than the screen measures it and adds **`.y-sb-scroll`**
  to the sidebar: the rail then scrolls and the items need a native `title` (the kit's tooltips are off there).
- Motion is CSS only and off under `prefers-reduced-motion`.

```html
<html lang="en" data-theme="light">            <!-- drop data-theme once the portal's CSS has dark mode -->
<link rel="stylesheet" href="/yondr-type.css"><link rel="stylesheet" href="/yondr-ui.css"><link rel="stylesheet" href="/app.css">
<body class="y-app">
  <div class="y-shell">
    <aside class="y-sb" id="y-sidebar" aria-label="Main"></aside>     <!-- mount() fills it -->
    <div class="y-main">                                               <!-- mount() adds .y-mbar for phones -->
      <main id="main"><section class="y-band">…</section><div class="y-page">…</div></main>
    </div>
  </div>
  <script src="/yondr-avatar.js"></script><script src="/yondr-shell.js"></script>
```

```js
const shell = YondrShell.mount({
  tool: 'Requests', toolIcon: 'requests', home: '/', user: me.email,     // toolIcon: needs yondr-icons.js
  logo: { light: '/brand/yondr-dark-green.svg', dark: '/brand/yondr-off-white.svg' },
  search: { label: 'Search', kbd: '/', onClick: openSearch },               // or href
  action: { label: 'New request', icon: 'plus', href: '/new' },             // the one Dark Green button
  groups: [
    { items: [{ id: 'home', label: 'Home', icon: 'home', href: '/' },
              { id: 'approvals', label: 'Approvals', icon: 'approve', href: '/approvals', count: 2, countLabel: '2 to approve' }] },
    { label: 'Projects', items: [{ id: 'p1', label: 'Pouch 3', color: 'moss', href: '/p/1' }] },
  ],
  foot: [{ id: 'tour', label: 'Tour', icon: 'help', onClick: startTour }],
  me: { email: me.email, name: me.name, role: 'Sales', href: '/me' },
  active: 'home',
  onSelect: (item, event) => {},                                            // single-page apps: route here
});
shell.setActive('approvals'); shell.setCount('approvals', 3);                // after navigation / new data
YondrAvatar.load();                                                          // once per page
```

**A portal that renders its own sidebar** (server-rendered, or a framework) uses the same classes: `aside.y-sb#y-sidebar`
holding `.y-sb-top` (`a.y-sb-logo` with light/dark `<img class="y-light-only|y-dark-only" alt="">`, `a.y-sb-tool`,
`button.y-sb-close`), `.y-sb-search`, `.y-sb-action`, `nav.y-sb-nav` with `p.y-sb-h` group labels and `a.y-sb-i`
items (an `svg.y-i` or `span.y-sb-sq[data-c]`, `span.y-sb-lb` label, optional `span.y-sb-cnt[aria-hidden]` plus a
`.y-vh` spoken count; `aria-current="page"` on the active one; `data-y-tip` = the tooltip), and `.y-sb-foot` with
`.y-sb-me`; `button.y-sb-pin[aria-controls][aria-pressed]` goes in `.y-sb-top` (wire() adds it if missing); a `header.y-mbar` with `button.y-mbar-menu` first in
`.y-main`. Then call `YondrShell.wire({ user })`. Only CSS is also fine (the rail only: no peek, pin, drawer or shortcut then).
`YondrShell.sidebarHTML(config)` returns the exact markup, for server rendering.

### Avatars: Google photo, else initials

- `YondrAvatar.html(email, { name, size: 'xs'|'sm'|'md'|'lg', label })` (escaped markup) or `.el(…)`; or write
  `<span class="y-av y-av--sm" data-y-av="email" data-y-name="Name" aria-hidden="true"></span>` and call
  `YondrAvatar.paint(container)`. Sizes 20 / 24 / 28 / 36 px; stacks in `.y-av-stack`.
- **Photo:** `YondrAvatar.load()` once per page asks `https://auth.overyondrdev.com/api/people/photos` and
  `/api/people` (names) with `credentials: 'include'`, caches both for the tab for 15 minutes (sessionStorage), and
  paints the page. Only `https://lh3.googleusercontent.com` images are shown, with `referrerpolicy="no-referrer"`,
  `loading="lazy"` and `alt=""`; a failed image is removed and the initials come back.
- **Initials:** first and last initials from the **directory name**, else the name the portal passed, else the
  email's local part split on `.` `_` or `-` (`sam.rivers` → SR; one word → one letter). On one of six **brand tints**
  picked deterministically from the email (Lichen tint, Sage, Moss, Off-white, Stone, Dark Green), so a person is
  always the same colour.
- **Accessibility:** next to a written name the avatar is `aria-hidden`; on its own pass `label` (the person's name)
  and it is `role="img"` with that name.
- **Who has a photo:** everyone who has signed in since 11 Dec 2026 (the sign-in keeps the photo). Others keep their
  initials until they next sign in: a Google Workspace photo lookup for people who haven't signed in (Admin SDK
  Directory or People API directory search) needs domain-wide delegation or a new OAuth scope, i.e. a Workspace admin
  grant and new credentials, so it is not done. Staging's fictional people and the test sign-in always get initials
  (the photos API answers 401 there).

### CSP for a portal using the kit

- `img-src` add `https://lh3.googleusercontent.com` (the photos).
- `connect-src` add `https://auth.overyondrdev.com` (the photos and directory API; most portals already have it for
  the people picker).
- Nothing else: the kit has no inline styles or scripts, loads no fonts or images itself, and needs no `style-src
  'unsafe-inline'`. The photos API already answers every `https://*.overyondrdev.com` origin with credentialed CORS
  (GET only, signed in only; yondr-auth `test/photos.test.mjs`).

### Rollout recipe (one portal)

1. **Copy the three files unchanged** into the portal's public files (bundled portals: add them to the bundler's list
   and content types, e.g. `css`, `js`). Load order: `yondr-type.css`, `yondr-ui.css`, the portal's CSS; the two
   scripts before the portal's own.
2. **CI compare** (next to the `yondr-type.css` compare):
   ```sh
   base=https://raw.githubusercontent.com/Overyondrdev/overyondr-website-v1/main/scripts/shared
   for f in yondr-ui.css yondr-shell.js yondr-avatar.js; do
     curl -fsSL "$base/$f" -o "/tmp/$f" && cmp "/tmp/$f" "public/$f" || { echo "public/$f differs from V1 scripts/shared/$f"; exit 1; }
   done
   ```
   Auto-fix: ask the owner to add the three copies to `FORBIDDEN` in both auto-fix workflows (owner-reviewed).
3. **CSP**: the two hosts above.
4. **Shell**: replace the portal's header or old sidebar with `.y-shell` + `YondrShell.mount` (or the markup contract
   + `wire`). Map every existing nav entry: same destinations, same role rules (the API still enforces them; the
   sidebar only hides), counts from the same source, the portal's search and main action in the search box and the
   Dark Green button, tour and the signed-in person (with Sign out reachable) in the footer.
5. **Restyle screens** onto the kit classes and tokens (band, cards, chips, buttons, tabs, panels, empty states);
   remove the portal's duplicates as they go. Status colours map onto the tints; project, vertical and type colours
   onto `data-c`. Keep text short.
6. **Avatars**: every person shown goes through `YondrAvatar` (drop the portal's own initials code, or make it call the
   kit); `YondrAvatar.load()` once per page.
7. **Dark mode**: pin `data-theme="light"` until the portal's own CSS is converted to `light-dark()` tokens; then drop
   it so the device setting applies.
8. **Check**: the layout check (`layout.mjs`) and the portal's click crawler at 375, 768 and 1280 px, in light and dark;
   the rail, drawer, `[` and the remembered choice by hand; axe at 1280 and 375. Staging first, as always.

## The Yondr home: one thing at a time

**Owner-approved design, 13 Dec 2026** ("One thing at a time", with a prominent personal greeting and "See everything"
in a bottom sheet). **Live at <https://overyondrdev.com>** since 13 Dec 2026; the preview address `/home-next` 301s to
`/`. The previous home (portal tiles, `src/pages/portal-classic.astro`) stays at `/classic` until 20 Dec 2026.

**Files (overyondr-website-v1):**

| File | Holds |
| --- | --- |
| `src/pages/portal.astro` | the page |
| `public/css/home.css` | its styles, on the kit's tokens |
| `public/js/home.js` | its behaviour |
| `src/worker/hub.js` | the data (handbook [02](02-platform-map.md#hub-api-one-home-across-the-portals)) |
| `src/data/whats-new.json` | **What's new**: a static changelog, newest first; add a line in the same PR as the change |
| `src/data/upcoming.json` | the owner-edited **Upcoming** list for people who aren't Brand Schedule members; past items drop off; empty hides the card |

- **Kit:** the sidebar is the kit's (`YondrShell.mount`, rail, drawer, `[`) and serves as the app switcher, with each
  app's tile from the portal icon map. Avatars come from `yondr-avatar.js`. Light only for now (`data-theme="light"`).
- **The sheet** (the interaction spec):
  - `role="dialog"` with `aria-modal`; focus moves to its title and Tab stays inside;
  - Escape, ×, a scrim click or a drag down past a third closes it, and focus goes back to the handle; the page
    behind is `inert`;
  - 250 ms up and 200 ms down; under reduced motion a 150 ms fade (the kit turns every other transition off);
  - on phones (≤ 720 px) it is full height, with the stages as a vertical list (≤ 900 px).
- **Search** (Cmd/Ctrl+K, `/`): a dialog with a combobox and listbox, arrow keys, Enter and Escape; focus stays inside.
- **Checks:**
  - `npm run check:layout` includes the home (`/`), with fictional hub data from `scripts/hub-fixture.mjs`, and `/classic`.
  - `npm run check:home` tests the sheet (open, focus trap, Escape, ×, scrim, drag, timings, reduced motion, phone
    layout), Later, search, a click crawl, link safety and axe (with `AXE_PATH`), at 375, 768, 1280 and 1440 px.
  - Both use a global Playwright and are not in CI. `npm test` covers the hub's data paths with fake bindings.

## Tours

**Owner, 13 Dec 2026:** *"Each portal has its own tutorial. Brief but informative. Don't use the Lichen color as the
outline to highlight. Shown on the first visit, tracked based on the user's login. It can always be accessed if they
want to go back to it, but we aren't forcing it on the user. If we add a new feature then we do a mini tutorial on the
new feature for existing users and add that step to the main tutorial if it's a major feature."*

**Live since 13 Dec 2026 in every portal** (shipped in one window with the sidebar below: V1 #143, then each portal's
PR the same hour). Each tour is version 1 (`TOUR_VERSION = 1`).

**One tour, in every portal:** `scripts/shared/yondr-tour.js` and `yondr-tour.css` (unchanged copies everywhere; each
portal's CI compares them with main here; `scripts/check-shared-tour.mjs` runs in the build, and `npm run check:shell`
drives it in a browser). The CSS uses the kit's tokens when present and its own brand values otherwise, so the Brand
Schedule and Christmas Cards (no UI kit) vendor the same two files rather than an adapted copy.

- **Spotlight on the real element:** a soft Dark Green 2 px outline (ink in dark mode) with a gentle shadow, **never
  Lichen**; the page outside is dimmed and clicks there do nothing. A small white card: the step count, a title, one
  line, Back / Next (Done, or Got it for one step) / Skip. A step pointing into the kit's sidebar opens the rail while
  it shows.
- **Never forced:** Skip and Escape always close it, and both count as seen. **Tour** in the sidebar footer (or the
  portal's own Help / "?" button) replays the full tour any time.
- **Keyboard and screen readers:** focus moves to Next and stays in the card (Tab), ← → step, Escape closes, focus goes
  back; the card is a labelled dialog and each step is announced (`aria-live`). Reduced motion: no movement. **Phones
  (≤ 720 px): a bottom card** (the top when the target sits where the card would be).
- **A missing target skips the step**; a target that exists but is hidden (the phone drawer) gets the card without a
  spotlight. A step can open its page first (`before`), and the tour returns to where it started.
- **Tracked by login in the portal's own database:** an additive table `tour_progress (email, tour_id, seen_version,
  completed_at, updated_at)`; `GET /api/tour?tour=<id>` and `POST /api/tour { tour, seen_version, done }` (signed in,
  the portal's CSRF rule on POST; the version only ever goes up). localStorage is only the fallback when the API can't
  be reached. The home uses the small D1 `yondr-home` (V1 binding `HOME_DB`). Staging resets empty the table, so test
  people start fresh. End-to-end tests that aren't about the tour set `localStorage['yondr-tour.off'] = '1'`.

**Adding a mini tour for a new feature** (the owner's rule: existing users see the new feature once; a major feature
also joins the main tour):

1. In the portal's tour file (table below), add one step for the feature with `since: TOUR_VERSION + 1` (e.g.
   `since: 2` while the tour is at 1): a real `target`, a short title and one line.
2. Bump the portal's `TOUR_VERSION` by one (`const TOUR_VERSION = 2`). Never lower it, and never change the `since`
   of an existing step.
3. Decide **major or minor**: a step is **major** by default (it joins the full tour that new people see). Mark a
   minor one `major: false`: it is shown only once as the mini tour, and its text lives in the portal's Help or README.
4. Limit it to roles if only some people have the feature (`roles: ['admin']`).
5. Update this section's table and the portal's README "Tour" in the same PR; the portal's tour end-to-end test
   already covers a version bump (a mini tour "New · 1 of 1", once).

People who saw the tour then get a **mini tour of only the new steps**, once ("New · 1 of 1"), on their next visit;
people who never saw it get the full tour (with the step if it is major).

| Portal | Tour file (on main) | CSRF header on `POST /api/tour` |
| --- | --- | --- |
| Home (V1) | `public/js/home.js` (`TOUR_STEPS`) | `X-Yondr-Home: 1` |
| Marketing Requests | `public/js/app.js` (`TOUR_STEPS`) | `X-Requested-With: mrp` |
| Yondr Tasks | `public/app.js` | `X-Yondr-Tasks: 1` |
| Asset Library | `public/app.js` | `X-Yondr-Assets: 1` |
| Ad Library | `public/app.js` | `X-Yondr-Ads: 1` |
| Feedback admin | `public/admin.js` | `X-Yondr-Feedback: 1` |
| Yondr Ops | `public/app.js` | `X-Yondr-Ops: 1` |
| Brand Schedule | `public/js/tour.js` | `X-Yondr-Schedule: 1` |
| Christmas Cards | `public/app.js` (`TOUR_STEPS`) | no extra header (the portal's usual CSRF rule) |

```js
const tour = YondrTour.create({
  id: 'assets', version: 1, user: me.email, roles: ['admin'],
  api: '/api/tour', headers: { 'X-Yondr-Assets': '1' },                   // the portal's CSRF header
  steps: [{ id: 'find', target: '.y-sb-search', title: 'Find any asset', body: 'Search by name…', since: 1 },
          { id: 'download', target: '[data-dl]', before: openAnAsset, title: 'Download the right file', body: '…', since: 1 }],
});
tour.auto();   // page load: the full tour on a first visit, or a mini tour of new steps
tour.start();  // the Tour button
```

**The tours (version 1):**

| Portal | Steps (title: line) |
| --- | --- |
| Home | Your next thing: Each day we pick the one thing that needs you most. Start here. · Do it, or Later: Do it opens it where it lives. Later moves it to the back for today. · See everything: Everything you have going on, across every portal, in one list. · Search everything: Press ⌘K (Ctrl K) to find requests, tasks, assets, ads and people. · Every app, one click: The sidebar takes you to each portal. A number means something is waiting. |
| Marketing Requests | Start a request: Tell us what you need in a few short questions, about 3–5 minutes. · Track it here: My requests shows where each one stands and who is on it. · Reviews and delivery *(requesters)*: Questions, reviews and finished work that need you land in Your work. · Approve requests *(approvers)*: Requests from your team wait here. Approve or decline in one click. · Pick up new work *(marketing team)*: New requests land in the Work queue. Assign them, or take one. · People and routing *(leads)*: Choose who handles each request type, and who approves. |
| Yondr Tasks | Your day starts here: My tasks shows everything assigned to you, in every project. · Your own board: Your private to-dos in To do, Doing and Done. Only you see it. · Drag to move work: Open a project as a board and drag cards between columns. On a phone, press and hold. · Everything about a task: Click a task to open its panel: dates, files, comments and subtasks. · Only what needs you: The Inbox collects mentions, replies and due dates. Workload shows who has room. |
| Asset Library | Find any asset: Search by name, or pick your vertical in the sidebar. Press / anywhere. · Download the right file: Every asset page has its sizes and formats. Drafts never download. · Comment on the spot: Click the asset to comment. Reply, agree, or @mention a colleague. · Keep your favourites: Save the assets you use most in a collection. · Add new assets *(contributors)*: Upload here. A Brand admin approves them before anyone sees them. · Approve uploads *(Brand admins)*: New uploads and review rounds wait here for your approval. |
| Ad Library | Start with a campaign: Each card shows a campaign’s status, dates and approved ads. Open one to see it all. · Find and download ads: Filter by size or status, open an ad, or tick several to download a zip. · Review waiting ads *(editors)*: Review lists every ad waiting for approval, oldest first. · Edit the copy *(editors)*: Click Edit to change an ad’s text with a live preview. · Give people access *(admins)*: On People, make someone a viewer, editor or admin. · Need anything else? *(viewers)*: Help has answers to everything, and this tour. |
| Feedback admin | Everything people sent: New feedback lands in the Inbox. Open an item to read it in full. · Decide in one click *(owners)*: Implement has it built, Later parks it with a reminder, Deny closes it. · Open an item *(admins)*: Reply, assign an owner or move it along. Owners make the final call. · See the flow: The Board shows every item by stage. Drag a card to move it on. · Find any item: Search by words, page or person. Press / anywhere. |
| Yondr Ops | Today at a glance: The Overview shows what is up, what broke and what needs you. · Issues to look at: Everything that needs a person, each with an owner and a status. · Every site, watched: Checks run every five minutes. Run them now from here. · Fixes waiting for you: Auto-fixes wait here until an owner approves them for live. · People and roles *(owners)*: Change who can do what in every portal, from one place. |
| Brand Schedule | Change when: Drag a bar sideways to change when. · Change the order: Drag a name up or down to change the order. Dates reflow. · Open the details: Click any item to open details and comment. · Careful with live work *(editors)*: Items in progress ask you to confirm twice. · Moves become requests *(everyone else)*: Items in progress need the owner’s OK: your move becomes a request. |
| Christmas Cards | Add your clients: Add one person at a time, or upload our address spreadsheet. · Your list: Only you and the card team see it. Fix anything marked Needs a look. · For the card team *(admins)*: Admin has everyone’s clients, the deadline and the export. |

Each tour replaces that portal's earlier one (the Asset Library's 5 steps and its review viewer's tutorial, Tasks' 7,
the Schedule's 4, the Ad Library's role tour, the Requests "How it works" toggle, the Christmas card guide). The
Requests staging **Walkthrough** (the owner's role-by-role demo on staging) is a test tool, not a tour, and stays.

## Portal icons

One family for every tool (**final**, owner 13 Dec 2026): a 24 px grid, a 1.75 stroke, round caps and joins, and one
solid **pin** dot in every glyph (the lock pin of the Yondr pouch, the family's signature), **r 1.5** across the family.

- **Two forms:**
  - the line glyph, in `currentColor`: `YondrIcons.line(name)`;
  - a coloured tile on the portal's brand tint, `YondrIcons.tile(name, { size: 'xs' | 'sm' | 'md' | 'lg' })`, sized
    24, 28, 40 or 52 px.
- **Names:** home, requests, tasks, library, ads, website, builder, feedback, schedule, cards, status, ops.
- **Home is the closed pouch**, its pin the flap's stud (r 1.75, as designed). Its tile draws a filled, two-tone pouch
  (the icon's `art`) instead of the line glyph. It is a drawn abstraction of the pouch, **not official brand art**,
  pending the brand team: no official pouch icon exists in the brand files.
- **Requests is the brief**: a page with a plus and a spark (chosen over a raised hand and an order stub).
- **Deck Builder is a slide on an easel** with a rising line, the pin at its peak (20 Dec 2026, owner: "deck builder
  needs an icon"); its tile is olive-lichen `#C5D58A` with a forest glyph. Before it, the hub named an icon that didn't
  exist (`art`), so the Deck Builder's tile was blank.
- **Where the map lives:** `scripts/shared/yondr-icons.js` holds the paths and `yondr-icons.css` the tile colours, with
  no inline styles. Both are copied into `dist/` at build.
- **Using it:** the Yondr home (the app switcher) and **every portal on the UI kit** (Requests, Tasks, Asset Library,
  Ad Library, Feedback admin, Ops, Deck Builder): each copies both files unchanged (its CI compares them) and shows its tile beside
  its name in the sidebar header and the phone menu bar, with `toolIcon: '<name>'` in `YondrShell.mount` (a portal
  with its own sidebar markup puts `YondrIcons.tile(name, { size: 'xs' })` and the name in a `span` inside
  `a.y-sb-tool.y-sb-tool--ic`, as Tasks does). Load `yondr-icons.js` and `.css` before the shell. To swap an icon,
  change its path in the JS (and its colours in the CSS) here, then copy to every portal in the same window.
- **The sheet:** `npm run build` checks the map's markup; the rendered family sheet of 13 Dec is in the owner's
  mockups (`icons-final.png`).

## Focus and accessibility

- **Focus ring**: `:focus-visible { outline: 3px solid forest; outline-offset: 2px }`; **lichen** on forest surfaces
  (side nav, hero panels, toasts). Never remove an outline without a replacement.
- **Text fields and selects** show focus as a forest border plus a lichen halo: `box-shadow: 0 0 0 3px rgb(218 255 107 / .7)`.
- Every control has a visible label or an accessible name; icon-only buttons have `aria-label`; when a visible label
  exists, the accessible name **starts with the visible text** (label in name, WCAG 2.5.3).
- A region that scrolls sideways (wide tables) is keyboard reachable: `tabindex="0"`, and a name if it is a `region`.
- Works at 375 px with no horizontal scroll; check each screen with axe at 1280 and 375 (no serious or critical issues).

## Header

**Moving to the UI kit sidebar** ([UI kit](#ui-kit-the-warm-a-look-the-sidebar-and-avatars)): every portal in scope
ends up with the light collapsible sidebar; until it has moved, the shells below apply. Christmas Cards and the Brand
Schedule keep theirs.

Two shells, one look.

**Top bar** (Dev Portal, Ad Campaigns, Asset Library, Christmas cards): sticky at the top, paper background, 1 px mist
bottom border and a soft shadow (stronger once scrolled is fine), **72 px** tall on desktop (16 px padding + 40 px
controls), one row of **56 px** on phones (a second row only if the tool's controls need it, as in Ad Campaigns).

**Side nav** (Marketing Requests, Feedback dashboard, Yondr Ops, Yondr Tasks: tools with many sections): a 248 px forest sidebar;
nav items 40 px (44 px on phones), radius 12 px, active item = lichen text on `rgb(218 255 107 / .14)`. On phones it
becomes a sticky header with a **Menu** button (Feedback, Ops) or a slide-out drawer (Requests).

Both shells use the same **brand block**:
- the Yondr wordmark, **104 px** wide (88 px on phones), dark green on paper, lichen on forest, links to
  `https://overyondrdev.com/` with `aria-label="Yondr Dev Portal — all portals"` and `alt=""` on the image;
- a 1 px divider, then the **tool label** (12 px, 600, `.14em`, uppercase; moss on paper, sage on forest; 11 px on
  phones) linking to the tool's own home;
- **who is signed in and Sign out**: the email (600, ink, ellipsis; hidden on phones) and a Sign out button
  (secondary pill, 40 px), or an account menu (avatar button whose accessible name includes the person's name) that
  holds Sign out. Side-nav tools put the email and Sign out at the bottom of the sidebar.

## Buttons

All buttons: inline-flex, centred, gap 8 px, **40 px** tall, padding `0 18px`, **pill** radius, 1.5 px border,
the button font (**Exposure [-50]**, `var(--font-button)` `var(--weight-button)`) at **15 px**, no wrapping. `:active` moves 1 px down. Disabled: opacity .45–.5, `not-allowed`.

| Kind | Look | When |
| --- | --- | --- |
| Primary | forest background, off-white text; hover forest-deep | The main action on a screen or in a dialog |
| Accent | lichen background, forest text; hover `#E6FF99` | One per screen at most, usually on a forest hero |
| Secondary | white, stone border, forest text; hover forest border + mist fill | Everything else, header buttons, Cancel |
| Danger | white, danger text; hover danger border + `#FBE4DF` fill | Delete, revoke, archive |
| Text / link | no border, forest, underlined (offset 4 px) | Inline actions such as "Clear filters" |
| Icon | 40 × 40 circle, secondary look, `aria-label` | Close, menu, bell |

## Inputs, selects and the filter bar

- Inputs and selects: **40 px**, radius 10 px, 1.5 px stone border, white, 15–16 px text (16 px in forms on phones so
  iOS doesn't zoom), placeholder at ≥ 4.5:1. Selects use the forest chevron inside the box (`appearance: none`,
  arrow 16–18 px from the right), never the browser's arrow.
- **Filter bar** (model: Ad Campaigns → Ads; the Christmas cards admin follows it):
  1. a **search pill** first (40 px, pill radius, leading search icon where the tool has one, `flex: 1 1 260px`,
     max 420 px; full width on phones), brand-coloured clear button;
  2. **chip groups**, each with an uppercase label (12 px, 700, moss); chips are 40 px secondary pills with
     `aria-pressed`, selected = forest with off-white text;
  3. **selects** (radius 10 px); a select with a value other than "all" gets a forest border and 600 weight;
  4. a spacer, then **Clear filters** (text button) and the **result count** in an `aria-live` region.
  The bar may stick under the header (`top: var(--top-h)`), paper at 94 % with a light blur. On phones it wraps; selects
  go `flex: 1 1 140px`.

## Tabs

A row with a 2 px stone baseline. Tabs: 16 px, 700, moss; the selected tab is forest with a 3 px forest underline.
`role="tablist"`/`tab`/`tabpanel`, arrow keys move between tabs, only the selected tab is in the tab order. A tab row
that scrolls sideways draws its focus ring inside (`outline-offset: -3px`).

## Dialogs

Native `<dialog>` with `showModal()` (focus is trapped and returned for free; Escape closes). Paper or white
background, radius **20 px**, a large soft shadow, backdrop `rgb(20 30 10 / .55)` with `blur(3px)`. Head: H2
title (Milling Triplex 1.5mm, 24 px) and a 40 px close icon button labelled "Close". Foot: actions on the right, primary last. Full screen on
phones (≤ 640 px). Focus the first field (or the dialog title) on open.

## Toasts

Bottom centre, fixed, max 480–520 px wide, forest background, off-white text, radius **12 px**, 12–16 px padding,
600 15 px; an error toast uses a dark red (`#6D1D11`–`#8E1F14`) with white text. In an `aria-live="polite"` region
(`role="status"`); they never take focus. An action or close button inside is lichen text.

## Cards, tables, empty states

- Cards: white, radius 16 px, 1 px (mist/stone) or 1.5 px mist border, soft shadow on hover only.
- Tables: 14 px; header cells moss, 600 (12 px uppercase allowed); rows separated by 1 px mist; `scope` on headers.
- Empty states: centred, 2 px dashed stone border, radius 16 px, H2 title (Milling Triplex 1.5mm, 24 px), moss text, one action button.

## Previews, text and the feedback tab

- **Previews and text never overlap.** A card or tile with a preview (a logo, a type specimen, a photo, a thumbnail)
  gives the preview its own area, fixed ratio, art scaled to fit (`object-fit: contain` with padding; `cover` for
  photos), and puts the title and description below or beside it, never on top. Small status pills and icon buttons
  with their own solid background may sit on a corner of a preview.
- **Leave room for the feedback tab.** The feedback widget's tab is fixed to the right edge, vertically centred,
  about 40 px wide (about 32 px at 480 px and below). Page content, section-head links ("See all", "All collections"),
  toolbars and side drawers keep that strip clear: right padding of at least the tab's width wherever the content
  reaches the edge (the Asset Library uses `--tab-room`: 52 px, 40 px on phones). Headers above the tab need nothing.
- **No clipped text and no sideways scroll**: headings, labels and buttons either fit or end in an ellipsis with the
  full text available (title or accessible name); wide tables scroll inside their own box (`position: relative` on the
  scroll box keeps visually hidden headers inside it).
- **Checked automatically**: a layout check measures the rendered page at phone, tablet and desktop widths and fails
  on five problems: horizontal scroll, text on a preview inside a card, clipped headings/labels/buttons, something
  important under the feedback tab, and *spill* (something sticking out of its card or board column). **The canonical
  helper is overyondr-website-v1 `scripts/layout.mjs`** (no app imports, no dependencies; `root: '#yondr-feedback'`
  checks inside the widget's Shadow DOM). Every other repository keeps a **byte-identical copy** (yondr-ops
  and overyondr-website-v2 `scripts/layout.mjs`; asset-library, digital-ads-portal, yondr-feedback,
  marketing-request-portal, christmass-cards and tasks-portal `e2e/layout.mjs`): change it here first, then copy it unchanged.
  Where it runs: Asset Library, ad library (viewer, editor and admin), feedback tool (the admin, and the widget's tab,
  panel, toolbar and tour), Marketing Requests (requester and owner pages, every brief step) and Christmas Cards (open
  and closed seasons, admin, and the public `/holiday` card at each stage) in their staging e2e suites
  (`e2e/layout.spec.mjs`, `e2e/08-layout.spec.mjs`); Dev Portal and sign-in pages (overyondr-website-v1
  `npm run check:layout`), Ops (yondr-ops `npm run check:layout`, local dev) and V2 (overyondr-website-v2
  `npm run check:layout`: every page at the five widths with the widget's tab and toolbar),
  driven by a global Playwright, so no new dependency, run by hand before a UI change.

## Where each tool implements it

| Tool (repository) | Stylesheet | Buttons | Inputs / filters | Header shell |
| --- | --- | --- | --- | --- |
| Dev Portal (overyondr-website-v1) | `/css/yondr-ui.css` (UI kit) + `src/layouts/Portal.astro`, `src/pages/portal*.astro`; the home `/css/home.css` + `/css/yondr-icons.css` | `.y-btn` (`--primary` Give feedback, `--quiet`, `--sm`) | (none) | **UI kit, live** (12 Dec 2026). The home (`/`, live 13 Dec 2026): **the kit sidebar as the app switcher**, portal tiles. Website Review, `/design` and `/classic` (the previous home, until 20 Dec): the kit look, no sidebar |
| Marketing Requests (marketing-request-portal) | `public/css/yondr-ui.css` (UI kit) + `public/css/base.css`, `work.css` | `.btn` `.primary` `.lime` `.danger` `.sm` `.lg` (kit look) | `.input` `.select`, `.filters`, `.filter-search` | **UI kit, live** (12 Dec 2026): UI kit sidebar (`YondrShell.mount`), drawer on phones |
| Ad Campaigns (digital-ads-portal) | `public/yondr-ui.css` (UI kit) + `public/app.css` | `.btn` `.forest` `.lime` `.line` `.sm` (kit look) | `.input`, `.toolbar`, `.chip`, `.tb-search` | **UI kit, live** (12 Dec 2026): UI kit sidebar |
| Asset Library (asset-library) | `public/yondr-ui.css` (UI kit) + `public/yondr-type.css` (shared, brand type) + `public/app.css` | `.btn` `.primary` `.lichen` `.danger` `.sm` (kit look) | `.input`, `.toolbar`, `.chip`, `.search-in` | **UI kit, live** (12 Dec 2026): UI kit sidebar (replaces the top bar) |
| Christmas cards (christmass-cards) | `public/app.css` | `.btn` `.btn-primary` `.btn-lichen` `.btn-danger` `.btn-sm` | `.field`, `.filters`, `.f-search`, `.chip` | Top bar |
| Yondr Tasks (tasks-portal) | `public/app.css` (kit look) + `public/yondr-type.css` (shared, brand type) | `.btn` `.primary` `.lichen` `.danger` `.sm` (kit look) | `.input`, `.filterbar`, `.chip`, `.search-pill` | **UI kit, live** (13 Dec 2026, tasks-portal#11 with the redesign #6 and My board #9): collapsible UI kit sidebar with Google avatars, drawer on phones |
| Feedback (yondr-feedback) | `public/yondr-ui.css` (UI kit) + `public/admin.css`; widget CSS inside `public/widget.js` (Shadow DOM, self-contained, unchanged) | `.btn` `.primary` `.lichen` `.danger` (kit look) | `.input`, `.toolbar`, `.controls` | **UI kit, live** (12 Dec 2026): UI kit sidebar; the widget unchanged |
| Yondr Ops (yondr-ops) | `public/yondr-ui.css` (UI kit) + `public/app.css` | `.btn` `.primary` `.lichen` `.danger` (kit look) | `.input`, `.filters` | **UI kit, live** (12 Dec 2026): UI kit sidebar; staff `/status` a plain page, no sidebar |
