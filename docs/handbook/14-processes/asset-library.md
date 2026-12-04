# Asset Library: process map

`assets.overyondrdev.com` (staging twin: `staging-assets.overyondrdev.com`) · repo `Overyondrdev/asset-library` · checked
against `main` at `9fb133f` (3 Dec 2026), plus verticals, quick types and asset links (asset-library#6) and the asset
page rework (Dec 2026: one download panel, owner-only management, brand guidelines, personal collections, a three-section
home page).

## Purpose and who uses it

Approved brand assets (logos, fonts, photos…) that staff download in any size. Contributors upload, Brand admins
approve and publish, and staff can ask for something that isn't there ("Can't find it?").

**Roles** (`src/auth.js`; D1 `roles`):

| Role | Who | Can |
| --- | --- | --- |
| Viewer | Every signed-in person | Browse, search, download, make requests, personal collections |
| Contributor | Given by a Brand admin | + upload, edit own drafts, submit / withdraw, create curated collections |
| Brand admin (`admin`) | Given by a Brand admin or owner | + the review queue (edit drafts and items in review, approve/publish, return), feature assets on home, change curated collections, answer requests, Insights, roles, see Settings |
| Owner | `OWNER_EMAILS` secret, or a D1 row given by an owner | + **Manage asset** (versions, extra files, edit published assets, unpublish, archive/restore), brand guidelines, change Settings (Cloudflare Images cost cap, *Require review before publishing*, *Only owners manage assets*), add/change/remove owners |

**Only owners manage assets** (owner setting `owner_only_management`, **on by default** since Dec 2026): with it off,
Brand admins edit and archive any asset and uploaders manage their own drafts and items in review, as before.

## The process

**Assets** (soft lifecycle; nothing is ever hard-deleted, stored files are never deleted):

1. **Create** (contributor+): an asset with a title, type and file. It starts as **Draft**, or **Review** if the
   contributor submits straight away. A Brand admin can create it as **Published**, unless the owner setting
   **Require review before publishing** is on (then it goes to **Review**).
2. **Edit** while Draft (the creator) or Draft/Review (any Brand admin, the review queue). **New versions and extra
   files: owners only**, in Manage asset (`/manage/asset/<id>`). Old versions are kept and can be restored.
3. **Submit** (creator): Draft → **Review**. **Withdraw**: Review → Draft.
4. **Approve** (Brand admin): Draft or Review → **Published** (needs a file); with **Require review before publishing**
   on, only Review → Published. **Return** (Brand admin): Review → Draft, with an optional note (asked for in a dialog,
   emailed to the uploader).
5. **Published**: visible to everyone while its rights haven't expired (`rights_expires`). Only **owners** edit it
   (Manage asset). **Unpublish** (owner): → Draft.
6. **Archive** (owner) from Draft, Review or Published → **Archived**. **Restore** (owner) → Draft.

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
  p -->|unpublish: owner| d
  d -->|archive: owner| a([Archived])
  r --> a
  p --> a
  a -->|restore: owner| d
  p -.->|14 days before: uploader + Brand admins emailed| w[Rights end soon]
  p -.->|rights expire: hidden from viewers| x[Expired]
```

**Verticals**: every asset is in zero or more of Education, Entertainment and Commercial (`assets.verticals`). No
vertical = **universal** (in every vertical), and **logos, fonts and colours are always universal**. People pick a
vertical on their first visit (kept in the browser and in `?v=` on browse pages; a switcher in the header). Browsing,
search, collections and the **quick types** under the search (Logos, Decks, Flyers, Videos, Photography, Social, Fonts,
Colours, with counts) show that vertical plus everything universal. Who sets verticals: the same people who can edit the
asset: owners in Manage asset; the uploader (own Draft) and Brand admins (Draft/Review) in Edit details and bulk edit;
on upload (defaulting to the vertical being browsed). The asset page shows them read-only.

**Links to one asset**: `/a/<id>/<slug>` (older `/a/<id>` links still work). *Copy link* on every asset page and tile.
Signed out, the link goes through the Yondr sign-in and back to the same asset. Anyone who can't see it (not published,
rights ended, archived) gets a "This asset isn't available" page. On an asset page the feedback widget is told the
asset, so feedback items carry it and the feedback admin links back to it (*Open the asset*).

**Asset page**: one download panel with choices that suit the asset (logos: colourway, format PNG/JPG/SVG + approved
alternates, size, background; photos: format and size; decks, flyers, video: the file and approved alternates; fonts:
family ZIP, desktop font, web font, embed code), one Download button and a plain summary. Plus *Copy link*, *Add to my
collection*, *Brand guidelines* (a modal) and, for owners, *Manage*. Drafts and items in review keep their review
buttons in the status banner.

**Brand guidelines**: D1 `guidelines`, per asset, per curated collection or per asset type; the modal shows the most
specific level that has any, else "Coming soon". Owners edit them (menu → Brand guidelines, and Manage asset). Seeded
only from existing material (logos, fonts, colours, photos).

**Home page**: exactly three sections: **Featured assets** (flagged by Brand admins and owners in Review & manage or
Manage asset), **Your collections** (each person's own, private; *Add to my collection* on asset pages and tile menus),
**Browse assets** (search, quick types, filters and sort, incl. *Recently added*). The brand team's curated collections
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

## Permissions (enforced by the Worker)

| Action | Viewer | Contributor | Brand admin | Owner |
| --- | --- | --- | --- | --- |
| See published, unexpired assets | yes | yes | yes | yes |
| See own drafts and items in review | – | yes | all | all |
| See expired and archived assets | – | – | yes | yes |
| Download, make a request, see own requests | yes | yes | yes | yes |
| Create (upload) an asset, import | – | yes | yes | yes |
| Edit details | – | own Draft | Draft and Review | any |
| New version, restore a version, extra files, Manage asset | – | – | – | yes |
| Submit / withdraw | – | own | yes | yes |
| Approve, return | – | – | yes (approve only from In review when review is required) | yes |
| Unpublish, archive, restore | – | – | – | yes |
| Feature assets on home | – | – | yes | yes |
| Set an asset's verticals | – | own Draft | Draft and Review | any |
| Brand guidelines: read / change | yes / – | yes / – | yes / – | yes / yes |
| Personal collections (own only) | yes | yes | yes | yes |
| Create a collection / change a collection | – / – | yes / – | yes / yes | yes / yes |
| Answer requests, Insights, People & roles | – | – | yes | yes |
| Add, change or remove an owner | – | – | – | yes |
| See Settings / change Settings (incl. *Require review before publishing*) | – | – | yes / – | yes / yes |

## Where the rules live

| Rule | File |
| --- | --- |
| Roles and owners | `src/auth.js` |
| Visibility (`canSee`), editing (`canEdit`), managing (`canManage`, setting `owner_only_management`), `TRANSITIONS`, versions, extra files, Featured, bulk | `src/assets.js`, `src/settings.js` |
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

## How to change this process

1. Asset lifecycle: `TRANSITIONS`, `canSee`, `canEdit` in `src/assets.js`. Requests: `REQ_STATUSES` and
   `updateRequest` in `src/library.js`.
2. Tests: `test/worker.test.js` (roles, visibility, workflow through the Worker), `test/rework.test.js` (owner-only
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
