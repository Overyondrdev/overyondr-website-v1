# Asset Library: process map

`assets.overyondrdev.com` · repo `Overyondrdev/asset-library` · checked against `main` at `ecfa442` (3 Dec 2026).

## Purpose and who uses it

Approved brand assets (logos, fonts, photos…) that staff download in any size. Contributors upload, Brand admins
approve and publish, and staff can ask for something that isn't there ("Can't find it?").

**Roles** (`src/auth.js`; D1 `roles`):

| Role | Who | Can |
| --- | --- | --- |
| Viewer | Every signed-in person | Browse, search, download, make requests |
| Contributor | Given by a Brand admin | + upload, edit own drafts, submit, new versions, extra files, create collections |
| Brand admin (`admin`) | Given by a Brand admin or owner | + approve/publish, return, unpublish, archive/restore, edit any asset, change collections, answer requests, Insights, roles, see Settings |
| Owner | `OWNER_EMAILS` secret, or a D1 row given by an owner | + change Settings (Cloudflare Images cost cap), add/change/remove owners |

## The process

**Assets** (soft lifecycle; nothing is ever hard-deleted, stored files are never deleted):

1. **Create** (contributor+): an asset with a title, type and file. It starts as **Draft**, or **Review** if the
   contributor submits straight away. A Brand admin can create it as **Published**.
2. **Edit** while Draft or Review: the creator (contributor) or any Brand admin. New versions and extra files
   follow the same rule. Old versions are kept and can be restored.
3. **Submit** (creator): Draft → **Review**. **Withdraw**: Review → Draft.
4. **Approve** (Brand admin): Draft or Review → **Published** (needs a file). **Return** (Brand admin): Review → Draft,
   with an optional note.
5. **Published**: visible to everyone while its rights haven't expired (`rights_expires`). Only Brand admins can edit
   it. **Unpublish** (Brand admin): → Draft.
6. **Archive** (Brand admin) from Draft, Review or Published → **Archived**. **Restore** → Draft.

```mermaid
flowchart LR
  new[Create: contributor] --> d[Draft]
  new -.->|submit at once| r[Review]
  new -.->|Brand admin creates as published| p
  d -->|submit: creator| r
  r -->|withdraw: creator| d
  r -->|return + note: Brand admin| d
  d -->|approve: Brand admin| p[Published]
  r -->|approve: Brand admin| p
  p -->|unpublish: Brand admin| d
  d -->|archive: Brand admin| a([Archived])
  r --> a
  p --> a
  a -->|restore: Brand admin| d
  p -.->|rights expire: hidden from viewers| x[Expired]
```

**Requests ("Can't find it?")**: any signed-in person asks for an asset (what, details, type, needed by). Brand admins
see all requests and set the status (open → in progress → done / declined), a response and optionally the asset that
answers it. The requester sees their own requests and the response in the app.

## Who is told, and what needs action

**Nobody is notified.** The Worker sends no email, in-app or Slack messages: a submitted asset, a returned asset and a
new or answered request are seen only by opening the app (Manage, Requests). Every change is in the audit log.

## Permissions (enforced by the Worker)

| Action | Viewer | Contributor | Brand admin | Owner |
| --- | --- | --- | --- | --- |
| See published, unexpired assets | yes | yes | yes | yes |
| See own drafts and items in review | – | yes | all | all |
| See expired and archived assets | – | – | yes | yes |
| Download, make a request, see own requests | yes | yes | yes | yes |
| Create (upload) an asset, import | – | yes | yes | yes |
| Edit, new version, extra files, restore a version | – | own Draft/Review | any | any |
| Submit / withdraw | – | own | yes | yes |
| Approve, return, unpublish, archive, restore | – | – | yes | yes |
| Feature or order assets | – | – | yes | yes |
| Create a collection / change a collection | – / – | yes / – | yes / yes | yes / yes |
| Answer requests, Insights, People & roles | – | – | yes | yes |
| Add, change or remove an owner | – | – | – | yes |
| See Settings / change Settings | – | – | yes / – | yes / yes |

## Where the rules live

| Rule | File |
| --- | --- |
| Roles and owners | `src/auth.js` |
| Visibility (`canSee`), editing (`canEdit`), `TRANSITIONS`, versions, extra files, bulk | `src/assets.js` |
| Collections, requests (`REQ_STATUSES`), Insights, roles | `src/library.js` |
| Routes, Settings (owners) | `src/api.js` |
| Cost cap for image transformations | `src/render.js`, `src/usage.js`, `src/settings.js` |
| Database | `src/schema.js` (additive only) |

## How to change this process

1. Asset lifecycle: `TRANSITIONS`, `canSee`, `canEdit` in `src/assets.js`. Requests: `REQ_STATUSES` and
   `updateRequest` in `src/library.js`.
2. Tests: `test/worker.test.js` (roles, visibility, workflow through the Worker). Run `npm run check`, `npm test`,
   `npm run deploy:dry`.
3. Staging first with end-to-end tests ([Runbooks](../09-runbooks.md#add-staging-and-end-to-end-tests-to-a-portal)), then
   update the README, the handbook and this map in the same PR.

## Known gaps and friction

- **No notifications at all.** Brand admins aren't told that something is waiting for review or that a request came in;
  contributors aren't told their asset was approved or returned; requesters aren't told their request was answered.
- **Review is optional.** A Brand admin can publish straight from Draft, or create an asset as Published.
- **Requests aren't connected to Marketing Requests.** The hook to forward them (`forwardRequest` in `src/library.js`)
  is empty, so there are two separate places to ask marketing for things.
- **Expiry is silent.** When rights expire the asset disappears for viewers; nobody is warned beforehand.
- **No feedback widget** on this portal, and Ops' auto-fix has no project mapping for it (`assets` isn't in
  `PROJECT_REPOS`).
