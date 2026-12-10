# 13 · Yondr UI: one look for every portal

**One shared set of design tokens and component rules for every signed-in tool on overyondrdev.com**: the Dev Portal
(home and Website Review), Marketing Requests, Ad Campaigns, Asset Library, Christmas Card Request, the Feedback
dashboard and widget, and Yondr Ops. It sits on top of the **Yondr Brand Guidelines v1.0** (Fraunces + Inter Tight,
Dark Green / Lichen / Off-White) and turns them into exact values, so a header, a button, a filter bar, a dialog or a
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
| Type | Display: Fraunces 500 (page titles `clamp(2rem, 4vw, 3rem)`, section titles 24–28 px). Text: Inter Tight 16/1.5; small 14 px; buttons 700 15 px; labels/eyebrows 600 12 px, `letter-spacing: .14em`, uppercase, moss |
| Motion | 0.2 s `cubic-bezier(.2, .7, .2, 1)`; rise-in 0.7 s; nothing loops. `prefers-reduced-motion: reduce` turns all of it off |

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
Inter Tight **700 15 px**, no wrapping. `:active` moves 1 px down. Disabled: opacity .45–.5, `not-allowed`.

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
background, radius **20 px**, a large soft shadow, backdrop `rgb(20 30 10 / .55)` with `blur(3px)`. Head: Fraunces
title (24 px) and a 40 px close icon button labelled "Close". Foot: actions on the right, primary last. Full screen on
phones (≤ 640 px). Focus the first field (or the dialog title) on open.

## Toasts

Bottom centre, fixed, max 480–520 px wide, forest background, off-white text, radius **12 px**, 12–16 px padding,
600 15 px; an error toast uses a dark red (`#6D1D11`–`#8E1F14`) with white text. In an `aria-live="polite"` region
(`role="status"`); they never take focus. An action or close button inside is lichen text.

## Cards, tables, empty states

- Cards: white, radius 16 px, 1 px (mist/stone) or 1.5 px mist border, soft shadow on hover only.
- Tables: 14 px; header cells moss, 600 (12 px uppercase allowed); rows separated by 1 px mist; `scope` on headers.
- Empty states: centred, 2 px dashed stone border, radius 16 px, Fraunces title (24 px), moss text, one action button.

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
| Asset Library (asset-library) | `public/app.css` | `.btn` `.primary` `.lichen` `.danger` `.sm` | `.input`, `.toolbar`, `.chip`, `.search-in` | Top bar |
| Christmas cards (christmass-cards) | `public/app.css` | `.btn` `.btn-primary` `.btn-lichen` `.btn-danger` `.btn-sm` | `.field`, `.filters`, `.f-search`, `.chip` | Top bar |
| Yondr Tasks (tasks-portal) | `public/app.css` | `.btn` `.primary` `.lichen` `.danger` `.sm` | `.input`, `.filterbar`, `.chip`, `.search-pill` | Side nav (drawer on phones) |
| Feedback (yondr-feedback) | `public/admin.css`; widget CSS inside `public/widget.js` (Shadow DOM, self-contained) | `.btn` `.primary` `.lichen` `.danger` | `.input`, `.toolbar`, `.controls` | Side nav |
| Yondr Ops (yondr-ops) | `public/app.css` | `.btn` `.primary` `.lichen` `.danger` | `.input`, `.filters` | Side nav |
