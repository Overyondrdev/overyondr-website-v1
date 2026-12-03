# Ad Campaigns: process map

`ads.overyondrdev.com` (staging twin `staging-ads.overyondrdev.com`) · repo `Overyondrdev/digital-ads-portal` · checked
against `main` at `44f5977` (3 Dec 2026).

## Purpose and who uses it

The library of Yondr display ads, grouped by **campaign**. Staff browse and download ads; editors upload ads or edit
their copy (the browser re-renders the ads), review them and record where they run (**placements**).

In code and data a campaign is an `ad_sets` row (API `/api/sets`) and a placement is a `campaigns` row. Only the
names on screen changed.

**Roles** (`src/roles.ts`; D1 `users.role`):

| Role | Who | Can |
| --- | --- | --- |
| Viewer | Everyone who signs in (`DEFAULT_ROLE`, default `viewer`) | Browse and download **approved ads only**, comment and suggest changes |
| Editor | Given by an admin | + create, edit, archive and restore campaigns; upload, re-render and replace ads; set ad status; review; supporting files; placements; copy history |
| Admin | Given by an admin; owners (`OWNER_EMAILS` secret) are always admins | + People page (roles, **How reviews work**, **Deleted items** with Restore), delete any ad, supporting file or placement |

## The process

1. **Campaign.** An editor creates a campaign (status planned / active / ended). Its address (slug) is fixed at
   creation. It can be **archived** (read-only) and restored.
2. **Ads arrive** in one of two ways:
   - **Upload** (editor): a file per ad. The upload form may set the status; it defaults to **In review** (with the
     setting below on, it can't be Approved).
   - **Edit copy** (editor): change the shared copy for the whole campaign or one ad's own copy. The editor's browser
     re-renders every affected ad (the tab must stay open) and replaces each file; a replaced file always goes back to
     **In review**.
   After a batch, the browser reports it and every editor and admin is told the ads need review.
3. **Comments and suggestions** (anyone). A viewer's "Suggest a change" is a comment of type *content*. Editors and
   the ad's uploader are told.
4. **Review** (editors). In the review queue an editor sets each ad to **Approved** or **Needs changes**, singly or in
   bulk. A thumbs-down vote also counts as asking for changes. Needs changes tells editors and the uploader.
   **Setting "A different person must approve each ad"** (admins, People → How reviews work; **default off** =
   any editor may approve any ad): when on, nobody approves an ad they uploaded or last re-rendered/replaced, and
   uploads can't start as Approved (the API answers 403).
   Viewers only ever receive **approved** ads (lists, counts, files, comments): an ad appears to them once approved.
5. **Fix and re-review.** An editor edits or replaces the ad → **In review** again.
6. **Use.** Anyone downloads ads (single, zip or kit). Editors record **placements** (planned / live / paused / ended)
   and attach ads to them.
7. **Retire.** An editor sets an ad to **Archived**, or archives the whole campaign. **Deleting** an ad, a supporting
   file or a placement (uploader/creator or an admin) only hides it: nothing is erased (row, comments, reviews,
   downloads, placement links and the file in R2 are kept), and an admin restores it from **People → Deleted items**.

```mermaid
flowchart LR
  up[Upload: editor] --> ir[In review]
  ed[Edit copy / replace file: editor] --> ir
  ir -->|approve: editor| ok[Approved]
  ir -->|needs changes / thumbs down: editor| nc[Needs changes]
  nc -->|edit or replace: editor| ir
  ok -->|copy edited or file replaced| ir
  ok -->|archive: editor| ar([Archived])
  ir --> ar
  nc --> ar
  up -.->|upload with status set, unless the setting is on| ok
  ok -->|delete: uploader or admin| del([Deleted: hidden, kept])
  del -->|restore: admin| ok
```

Campaign status: planned ⇄ active ⇄ ended ⇄ archived (any editor; archived blocks uploads, copy edits, supporting
files and placement changes with a 409 until restored). Placement status: planned / live / paused / ended (editor).

## Who is told, and what needs action

Notifications go to the in-app bell (refreshed every minute) and, if the `SLACK_WEBHOOK_URL` secret is set, to Slack
(on staging, Slack messages go to the staging Outbox instead).
**There is no email.** Nothing is marked as needing action.

| When | Who |
| --- | --- |
| Ads uploaded or re-rendered | Every editor and admin ("needs review") |
| Comment or suggestion on an ad | Every editor and admin, plus the ad's uploader |
| Ad set to Needs changes, or thumbs-down | Every editor and admin, plus the uploader |
| Role changed | That person |

## Permissions (enforced by the Worker)

Every write goes through the `editor()` guard in `src/index.ts`; people management through `usersApi()` in
`src/roles.ts`.

| Action | Viewer | Editor | Admin |
| --- | --- | --- | --- |
| See every campaign | yes | yes | yes |
| See ads in review / needs changes / archived (and their files and comments) | – (404) | yes | yes |
| Download, comment, suggest a change | yes | yes | yes |
| Create / edit / archive / restore a campaign | – | yes | yes |
| Upload, edit copy, replace a file, see copy history | – | yes | yes |
| Set ad status, bulk status, thumbs up/down review | – | yes (not approving own ads when the setting is on) | yes (same) |
| Supporting files: add | – | yes | yes |
| Supporting files: delete | – | own uploads | any |
| Delete an ad (hidden, kept) | – | own uploads | any |
| Placements: delete (hidden, kept) | – | own | any |
| Deleted items: see and restore | – | – | yes |
| How reviews work (setting) | – | – | yes |
| Placements: create, edit, attach ads | – | yes | yes |
| People: give or remove roles | – | – | yes (not own, not owners) |

## Where the rules live

| Rule | File |
| --- | --- |
| Roles, owners, default role, People API | `src/roles.ts` |
| Ad, campaign and placement statuses; every route and the `editor()` guard; archived = read-only (`writable()`); approved-only for viewers (`visibleAds()`, `fileAllowed()`); delete = `removed_at`, restore (`/api/archive`) | `src/index.ts` |
| Process settings (`separate_reviewer`) and who counts as an ad's author (`isAuthor()`) | `src/settings.ts`, D1 `settings` |
| Staging twin (test sign-in, reset, sample data, Outbox, ribbon) | `src/staging.ts`, `src/test-people.js` |
| Who is notified | `src/notify.ts` (`editors()`), `notifyChanges()` / `logRerender()` / `addComment()` in `src/index.ts` |
| Re-render in the browser, review queue UI | `public/editor.js`, `public/render.js`, `public/app.js` |
| Ad template | `generator/ad.html` |
| Database | `migrations/` (new file per change; applied before the new code goes live) |
| Help and tour | `public/help-content.js`, `public/tour.js` |

## How to change this process

1. Statuses: `STATUSES`, `SET_STATUSES`, `CAMPAIGN_STATUSES` in `src/index.ts`. Who may do what: the `editor()` /
   `can(who, 'admin')` checks in `src/index.ts` and `src/roles.ts`.
2. Notifications: the `notify()` calls above.
3. A rule the owner may want to change becomes a **setting** (`src/settings.ts`: a default plus an admin choice in D1).
4. Tests: `npm test` (unit tests through the real Worker in local workerd: `test/rules.test.mjs`,
   `test/staging.test.mjs`) and the end-to-end tests on staging (`e2e/`, `npm run e2e:staging`; journeys for viewer,
   editors and admin, plus permissions). Add both for any new rule; deploy to staging first
   ([08](../08-how-we-work.md#every-change-goes-to-staging-first)).
5. Update the help article in `public/help-content.js`, the tour step if it moved, the README and this map in the same PR.

## Known gaps and friction

- **Separation of duties is off by default.** The setting exists (People → How reviews work); until an admin turns it
  on, any editor can approve their own uploads or edits, or upload straight as Approved.
- **No email and no "action needed".** Review requests go to the bell (and Slack if set) for every editor at once, with
  no owner per ad or campaign.
- **Re-rendering needs the editor's tab open** until it finishes, and doesn't work in Safari.
- **No link to Marketing Requests.** A paid-ads request there is delivered by pasting an ad-library link; approval here
  and acceptance there are separate.
- **Viewers see few ads until editors catch up on reviews**: on 3 Dec 2026, 5 of the 90 live ads were approved.
