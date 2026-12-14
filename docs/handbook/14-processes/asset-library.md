# Asset Library: process map

`assets.overyondrdev.com` (staging twin: `staging-assets.overyondrdev.com`) · repo `Overyondrdev/asset-library` · checked
against `main` at `9fb133f` (3 Dec 2026), plus verticals, quick types and asset links (asset-library#6) and the asset
page rework (Dec 2026: one download panel, management off the asset page, brand guidelines, personal collections, a
three-section home page under the header), and management by Brand admins with admin access decided by owners
(asset-library#10), and drafts open for feedback (asset-library#14).

## Purpose and who uses it

Approved brand assets (logos, fonts, photos…) that staff download in any size. Contributors upload, Brand admins
approve and publish, and staff can ask for something that isn't there ("Can't find it?").

**Roles** (`src/auth.js`; D1 `roles`):

| Role | Who | Can |
| --- | --- | --- |
| Viewer | Every signed-in person | Browse, search, download, make requests, personal collections |
| Contributor | Given by a Brand admin or owner | + upload, edit own drafts, submit / withdraw, create curated collections |
| Brand admin (`admin`) | Given by an **owner only** | + the review queue (edit drafts and items in review, approve/publish, return), **Manage asset** (versions, extra files, edit published and archived assets, verticals, unpublish, archive/restore, bulk Archive), feature assets on home, change curated collections, answer requests, Insights, give/remove Contributor, see Settings |
| Owner | `OWNER_EMAILS` secret, or a D1 row given by an owner | + **who is a Brand admin or owner**, brand guidelines, change Settings (Cloudflare Images cost cap, *Require review before publishing*, *Who manages assets*) |

**Who manages assets** (owner's decision, Dec 2026): Brand admins and owners, in Manage asset (`/manage/asset/<id>`),
never on the asset page (it has only a small *Manage* link). The owner setting **Who manages assets**
(`asset_managers`: *Brand admins and owners*, the default, or *Owners only*) can narrow it. It replaced *Only owners
manage assets* (`owner_only_management`, asset-library#9), which is no longer read. **Owners decide who has admin
access**: only owners give, change or remove Brand admin and Owner (a Brand admin gets 403 and sees roles read-only:
"Only owners can change admin access."); Brand admins still give and remove Contributor. Role changes are audited.

## The process

**Assets** (soft lifecycle; nothing is ever hard-deleted, stored files are never deleted):

1. **Create** (contributor+): an asset with a title, type and file. It starts as **Draft**, or **Review** if the
   contributor submits straight away. A Brand admin can create it as **Published**, unless the owner setting
   **Require review before publishing** is on (then it goes to **Review**).
2. **Edit** while Draft (the creator) or Draft/Review (any Brand admin, the review queue). **New versions and extra
   files: Brand admins and owners**, in Manage asset (`/manage/asset/<id>`). Old versions are kept and can be restored.
3. **Submit** (creator): Draft → **Review**. **Withdraw**: Review → Draft.
4. **Approve** (Brand admin): Draft or Review → **Published** (needs a file); with **Require review before publishing**
   on, only Review → Published. **Return** (Brand admin): Review → Draft, with an optional note (asked for in a dialog,
   emailed to the uploader).
5. **Published**: visible to everyone while its rights haven't expired (`rights_expires`). Brand admins and owners
   edit it (Manage asset). **Unpublish** (Brand admin/owner): → Draft.
6. **Archive** (Brand admin/owner) from Draft, Review or Published → **Archived**. **Restore** (Brand admin/owner) → Draft.

**Drafts open for feedback** (owner's request, Dec 2026; asset-library#14): a Brand admin or owner can share a **Draft**
with all staff for comments, in Manage asset (*Open for feedback* / *Close for feedback*, audited). It is a flag on the
draft (`assets.feedback_open`), not a new status. Every signed-in person then sees it in Browse, its quick type, vertical
and collections with the **Draft** badge; the asset page has a "Draft for review: share your thoughts with the Feedback
button" banner, shows every page as images, and says **Not approved for use yet** instead of the download panel. Only
Brand admins, owners and the uploader can download it (enforced in the Worker). Never Featured or "Recently added".
Publishing it as usual (or submitting or archiving it) ends the flag. First use: the three US Education flyer design
options (collection "US Education flyer: new design options").

```mermaid
flowchart LR
  new[Create: contributor] --> d[Draft]
  new -.->|submit at once| r[Review]
  new -.->|Brand admin creates as published| p
  d -->|submit: creator| r
  r -->|withdraw: creator| d
  r -->|return + note: Brand admin| d
  d -->|approve: Brand admin, unless review is required| p[Published]
  r -->|approve: Brand admin| p
  p -->|unpublish: Brand admin / owner| d
  d -->|archive: Brand admin / owner| a([Archived])
  r --> a
  p --> a
  a -->|restore: Brand admin / owner| d
  p -.->|14 days before: uploader + Brand admins emailed| w[Rights end soon]
  p -.->|rights expire: hidden from viewers| x[Expired]
  d -.->|open for feedback: Brand admin / owner| f[Draft open for feedback: all staff see and comment; nobody downloads]
  f -->|approve: Brand admin| p
```

**Verticals**: every asset is in zero or more of Education, Entertainment and Commercial (`assets.verticals`). No
vertical = **universal** (in every vertical), and **logos, fonts and colours are always universal**. People pick a
vertical on their first visit (kept in the browser and in `?v=` on browse pages; a switcher in the header). Browsing,
search, collections and the **quick types** under the search (Logos, Decks, Flyers, Videos, Photography, Social, Fonts,
Colours, with counts) show that vertical plus everything universal. Who sets verticals: the same people who can edit the
asset: Brand admins and owners in Manage asset; the uploader (own Draft) and Brand admins (Draft/Review) in Edit details and bulk edit;
on upload (defaulting to the vertical being browsed). The asset page shows them read-only.

**Links to one asset**: `/a/<id>/<slug>` (older `/a/<id>` links still work). *Copy link* on every asset page and tile.
Signed out, the link goes through the Yondr sign-in and back to the same asset. Anyone who can't see it (not published,
rights ended, archived) gets a "This asset isn't available" page. On an asset page the feedback widget is told the
asset, so feedback items carry it and the feedback admin links back to it (*Open the asset*).

**Asset page**: one download panel with choices that suit the asset (logos: colourway, format PNG/JPG/SVG + approved
alternates, size, background; photos: format and size; decks, flyers, video: the file and approved alternates; fonts:
family ZIP, desktop font, web font, embed code), one Download button and a plain summary. Plus *Copy link*, *Add to my
collection*, *Brand guidelines* (a modal) and, for Brand admins and owners, *Manage*. Drafts and items in review keep their review
buttons in the status banner.

**Brand guidelines**: D1 `guidelines`, per asset, per curated collection or per asset type; the modal shows the most
specific level that has any, else "Coming soon". Owners edit them (menu → Brand guidelines, and Manage asset). Seeded
only from existing material (logos, fonts, colours, photos).

**Home page**: the header (search and the quick types with counts for the vertical), then exactly three sections: **Featured assets** (flagged by Brand admins and owners in Review & manage or
Manage asset), **Your collections** (each person's own, private; *Add to my collection* on asset pages and tile menus),
**Browse assets** (driven by the header's search; filters and sort, incl. *Recently added*). The brand team's curated collections
are no longer on home; `/collections` still works.

**Requests ("Can't find it?")**: any signed-in person asks for an asset (what, details, type, needed by). Brand admins
see all requests and set the status (open → in progress → done / declined), a response, optionally the asset that
answers it and the Marketing Requests ref (`MR-…`) if it went there. The requester sees their own requests and the
response in the app. When something has to be **made**, the dialog and each open request link to a new Marketing Request
of the closest type (photo/product → Photography, video → Video, icon → Graphic design, else → Brand files or templates;
the title is in the address, and Marketing Requests starts the draft with it). There is no automatic forwarding: Marketing
Requests has no server-to-server API.

## Who is told, and what needs action

Email through Resend from `assets@overyondrdev.com` (`src/notify.js`), **off until the `RESEND_API_KEY` secret is set**
(owner step). No in-app inbox: the menu counts (Review & manage, Asset requests) are the in-app side. Nobody is emailed
about their own action. On staging, every email goes to the Outbox.

| Event | Who | Needs action |
| --- | --- | --- |
| Submitted for review (or uploaded as "Submit for review") | Brand admins and owners; at most one email per submitter every 15 minutes | Yes: review |
| New "Can't find it?" request | Brand admins and owners | Yes: answer |
| Published | The uploader (one email for a bulk approval) | No |
| Returned to draft (with the note) | The uploader | Yes: fix and resubmit |
| Request gets a new reply, or is done / declined | The requester | No |
| Rights end within 14 days (daily, first request of the day) | The uploader, Brand admins and owners; once per asset and date | Yes: renew or replace |

Every change is also in the audit log.

**Asset review** (owner, 7 Dec 2026: "Feedback is for assets, not the asset library … a world class asset feedback
system"; [Feedback](feedback.md#asset-review); asset-library README "Asset review"; reworked twice on 8 Dec 2026 after the owner's reviews; **live since 8 Dec 2026**): every asset of every type is a
review viewer (pages, photos, logos, social, decks, a video's poster frame; a typeface's specimen and a colour's swatch
sheet drawn in the browser), with a floating toolbar (owner: *"the tool bar for commenting needs to be floating and
available for all assets all of the time"*):
click the spot to comment (a small composer with Post and Cancel), avatars on the asset, *Comments near here* with
Agree, a review toolbar, versions and compare, the asset's review state, and **one conversation place**: the comments
panel (a bottom sheet on phones), where every thread opens with its reply box always visible, **Resolve** as the one
primary action and In progress / Won't change in the status chip's menu. Real-use tests click every control in a real
browser, as every persona and as an owner of the library who is not an owner of the feedback tool. Second review (8 Dec
2026): **review rounds** in a one-line header with a details drawer (reviewers and decisions, due date, rounds history),
every tool on the toolbar, real zoom (Fit to screen / Fit width / 50–400 %), fine 2 px marks, the site's dropdowns, a
tour (since 13 Dec 2026 the portal's one tour, replayed from *Tutorial* in the toolbar's ⋯ menu), Reply · Ask a question with "Waiting for answer", search, filters, groups and bulk actions in the
panel, and **no downloads of anything unpublished, for anyone** (`canDownload`). **Everyone signed in sees all comments** (owner, 7 Dec
2026: "for now … allow everyone to see everyones comments and feedback. We will create a hierarchy later"; the feedback
tool's setting, `own` brings the hierarchy back). Comments are handled by people: assign, Open → In progress → Resolved,
Won't change (with a reason). **Only Brand admins and owners approve; only owners publish.** **Publish** (only when
Approved, one confirmed step, *Publish anyway* recorded when comments are still open): the approved version becomes the
official asset (published, downloadable by the normal rules, no longer open for feedback), the review is frozen (who
approved, who published, when, which version) and its comments become read-only history. *Reopen review* (owners)
starts a new round. The feedback tool asks this library
`GET /api/ops/my-role` as the person to decide. Comments from before have no spot (*General (no exact spot)*); Brand
admins can place them. The compare view shows Brand admins a count per option. The site's Feedback tab steps aside on
asset pages (*Feedback about this site* in the viewer's More menu).

## Permissions (enforced by the Worker)

| Action | Viewer | Contributor | Brand admin | Owner |
| --- | --- | --- | --- | --- |
| See published, unexpired assets | yes | yes | yes | yes |
| See own drafts and items in review | – | yes | all | all |
| See and comment on drafts open for feedback (no download for anyone until published; owner, 8 Dec 2026) | yes | yes | yes | yes |
| Open / close a draft for feedback | – | – | yes | yes |
| See expired and archived assets | – | – | yes | yes |
| Download, make a request, see own requests | yes | yes | yes | yes |
| Create (upload) an asset, import | – | yes | yes | yes |
| Edit details | – | own Draft | any | any |
| New version, restore a version, extra files, Manage asset | – | – | yes | yes |
| Submit / withdraw | – | own | yes | yes |
| Approve, return | – | – | yes (approve only from In review when review is required) | yes |
| Unpublish, archive, restore | – | – | yes | yes |
| Feature assets on home | – | – | yes | yes |
| Set an asset's verticals | – | own Draft | any | any |
| Brand guidelines: read / change | yes / – | yes / – | yes / – | yes / yes |
| Personal collections (own only) | yes | yes | yes | yes |
| Create a collection / change a collection | – / – | yes / – | yes / yes | yes / yes |
| Answer requests, Insights | – | – | yes | yes |
| Give or remove Contributor | – | – | yes | yes |
| Give, change or remove Brand admin or Owner | – | – | – (read-only) | yes |
| See Settings / change Settings (incl. *Require review before publishing*) | – | – | yes / – | yes / yes |
| Comments on an asset: see | everyone's (setting; *own* = own, mentioned, assigned) | everyone's (same) | everyone's | everyone's |
| Comments: assign; Won't change | – | – | yes | yes |
| Comments: In progress / Done | when assigned | when assigned | any | any |
| Comments: reply, ask a question, @mention, Agree / Disagree | on what they see | on what they see | any | any |
| Comments: resolve / reopen; place a general comment; carry forward | own | own | any | any |
| Asset review state (In review / Changes requested / Approved), digest | see | see | set | set |
| Publish an Approved asset (freezes the review); Reopen review | – | – | – | yes |

## Where the rules live

| Rule | File |
| --- | --- |
| Roles and owners | `src/auth.js` |
| Visibility (`canSee`, `openForFeedback`, `canDownload`), editing (`canEdit`), managing (`canManage`, setting `owner_only_management`), `TRANSITIONS`, versions, extra files, Featured, bulk | `src/assets.js`, `src/settings.js` |
| Brand guidelines (lookup, owners' editing; seed in `src/guidelines-seed.js`) | `src/guidelines.js` |
| Personal collections | `src/mine.js` |
| Download panel per asset kind, Recently added | `public/js/detail.js`, `public/js/rules.js` |
| Verticals (universal rule), quick types, brand palette, asset links | `public/js/verticals.js` (used by the page and `src/assets.js`) |
| Collections, requests (`REQ_STATUSES`, `marketingRequestUrl`), Insights, roles | `src/library.js` |
| Notifications, daily rights-expiry job | `src/notify.js`, `src/daily.js` |
| *Require review before publishing* | `src/settings.js` (`require_review`), `src/assets.js` (`transition`, `createAsset`) |
| Staging twin (test sign-in, reset, sample library, Outbox) | `src/staging.js`, `src/test-people.js` |
| Routes, Settings (owners) | `src/api.js` |
| Cost cap for image transformations | `src/render.js`, `src/usage.js`, `src/settings.js` |
| Database | `src/schema.js` (additive only) |
| Asset review: the viewer (`public/js/review.js`), its rules (`review-model.js`), the feedback tool's API (`review-api.js`), which assets get it (`annotate.js`), per-version pages (`reviewVersions` in `src/assets.js`), the compare counts, the role the feedback tool asks for (`GET /api/ops/my-role`) | `public/js/review*.js`, `public/js/annotate.js`, `public/js/detail.js`, `public/js/compare.js`, `src/assets.js`, `src/api.js` |

## How to change this process

1. Asset lifecycle: `TRANSITIONS`, `canSee`, `canEdit` in `src/assets.js`. Requests: `REQ_STATUSES` and
   `updateRequest` in `src/library.js`.
2. Tests: `test/worker.test.js` (roles, visibility, workflow through the Worker), `test/feedback-drafts.test.js`
   (drafts open for feedback), `test/rework.test.js` (owner-only
   management, guidelines, personal collections, Featured, Recently added), `test/notify.test.js` (who is
   told, the review setting, requests), `test/staging.test.js`. Run `npm run check`, `npm test`, `npm run deploy:dry`.
3. Staging first: `npm run deploy:staging`, then `npm run e2e:staging` (`e2e/journey.spec.mjs`,
   `e2e/permissions.spec.mjs`, `e2e/rework.spec.mjs`); then update the README, the handbook and this map in the same PR.

## Known gaps and friction

- **Email is off until the owner adds the Resend key** (`RESEND_API_KEY` on `yondr-asset-library`); until then nobody is
  told anything outside the app. Work inboxes may also need `overyondrdev.com` on Gmail's approved-senders list.
- **Existing assets have no vertical** (universal). Photos, decks, flyers and social posts added later need their
  verticals set, or they show in every vertical. Colours' CMYK and Pantone values aren't recorded yet (HEX/RGB only).
- **Review is optional by default.** A Brand admin can publish straight from Draft unless the owner turns on
  *Require review before publishing*.
- **Requests aren't forwarded automatically to Marketing Requests**: people follow a link and start a new request
  there (the draft starts with the library request's title), and a Brand admin notes the `MR-…` ref by hand.
- **The rights-expiry check has no cron**: it runs on the first API request of each UTC day, so on a day nobody opens
  the library the reminder comes the next time someone does.
- Ops' auto-fix maps the feedback project `assets` to this repository, but the repository has no auto-fix workflows,
  so its issues go to a person.
