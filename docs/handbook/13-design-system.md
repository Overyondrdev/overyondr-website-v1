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

- **Each tool keeps its own CSS.** There is no shared stylesheet loaded at runtime: the apps are bundled into their
  Workers and locked down by Content Security Policies, and one tool must never break another. Instead, every tool
  uses **the same values and the same class behaviour**, written out below.
- Each tool's stylesheet has a comment `Yondr UI (… 13-design-system.md)` next to its tokens. Class names differ
  between repositories (table at the end); the look and behaviour don't.
- Keep each tool's identity: its own name in the header label, its own hero, its own content. Headers, buttons,
  inputs, filters, tabs, dialogs, toasts and focus rings match.

## Tokens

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

## Focus and accessibility

- **Focus ring**: `:focus-visible { outline: 3px solid forest; outline-offset: 2px }`; **lichen** on forest surfaces
  (side nav, hero panels, toasts). Never remove an outline without a replacement.
- **Text fields and selects** show focus as a forest border plus a lichen halo: `box-shadow: 0 0 0 3px rgb(218 255 107 / .7)`.
- Every control has a visible label or an accessible name; icon-only buttons have `aria-label`; when a visible label
  exists, the accessible name **starts with the visible text** (label in name, WCAG 2.5.3).
- A region that scrolls sideways (wide tables) is keyboard reachable: `tabindex="0"`, and a name if it is a `region`.
- Works at 375 px with no horizontal scroll; check each screen with axe at 1280 and 375 (no serious or critical issues).

## Header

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
| Dev Portal (overyondr-website-v1) | `src/layouts/Portal.astro`, `src/pages/portal*.astro` | `.who a/button`, `.cta` | (none) | Top bar |
| Marketing Requests (marketing-request-portal) | `public/css/base.css`, `work.css` | `.btn` `.primary` `.lime` `.danger` `.sm` `.lg` | `.input` `.select`, `.filters`, `.filter-search` | Side nav + top bar |
| Ad Campaigns (digital-ads-portal) | `public/app.css` | `.btn` `.forest` `.lime` `.line` `.sm` | `.input`, `.toolbar`, `.chip`, `.tb-search` | Top bar |
| Asset Library (asset-library) | `public/yondr-type.css` (shared, brand type) + `public/app.css` | `.btn` `.primary` `.lichen` `.danger` `.sm` | `.input`, `.toolbar`, `.chip`, `.search-in` | Top bar |
| Christmas cards (christmass-cards) | `public/app.css` | `.btn` `.btn-primary` `.btn-lichen` `.btn-danger` `.btn-sm` | `.field`, `.filters`, `.f-search`, `.chip` | Top bar |
| Yondr Tasks (tasks-portal) | `public/app.css` | `.btn` `.primary` `.lichen` `.danger` `.sm` | `.input`, `.filterbar`, `.chip`, `.search-pill` | Side nav (drawer on phones) |
| Feedback (yondr-feedback) | `public/admin.css`; widget CSS inside `public/widget.js` (Shadow DOM, self-contained) | `.btn` `.primary` `.lichen` `.danger` | `.input`, `.toolbar`, `.controls` | Side nav |
| Yondr Ops (yondr-ops) | `public/app.css` | `.btn` `.primary` `.lichen` `.danger` | `.input`, `.filters` | Side nav |
