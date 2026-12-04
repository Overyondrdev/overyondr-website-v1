# 09 · Runbooks

Step-by-step for common jobs. Anything marked **(owner)** needs the owner's login or approval.

## Get a new colleague access

Nothing to do: everyone with an @overyondr.com Google account can sign in. To give them a role:
- **Admin of Feedback and Ops**: Feedback → People & access → type their name → pick → *Admin* → **Add admin**.
- **Marketing Requests**: People & routing → **Add a person** → pick from the directory → role and manager.
- **Ad Campaigns**: People → **Give someone access** → pick → role → Save.
- **Christmas cards**: /admin → Admins → pick → **Add admin**.
- Add them to the **Team Contact List** sheet if they're not there, so they show up in the pickers within about 6 hours.

## Someone leaves

1. Remove them from the Team Contact List: they stop appearing in pickers at the next sync.
2. Their Google account is disabled by IT, so they can no longer sign in anywhere.
3. Remove admin or elevated roles in each tool (the quarterly access review lists them).

## Add a new site or portal

1. Own repository, own Worker on `<name>.overyondrdev.com`, with `workers_dev: false` and `preview_urls: false`.
2. Copy `auth/src/session.js` unchanged; set `YONDR_AUTH_PUBLIC_JWK` and `ALLOWED_EMAIL_DOMAINS="overyondr.com"`.
3. Check the session on **every** request, static files included (`run_worker_first: true` or bundle the files).
   Pages → `loginUrl(request)`; APIs → 401.
4. **Before the address goes live:** test signed out (you must land on the sign-in page). Access is Bypass, so nothing
   else protects it.
5. Add its name and one-line purpose to `SITES` in `auth/src/pages.js` (shown on the sign-in page), and deploy `auth`.
6. Add the host to Ops: `GATE` in `yondr-ops/src/checks.js` (+ `EXPECTED_INVENTORY`, `WORKERS`, `BUILDS`).
7. **Required, before launch:** add the host to the Access app "Yondr sites (Google sign-in)" (Bypass). Ops raises a
   warning for any site that isn't listed (the Asset Library was missed at launch on 29 Nov 2026 and fixed the next day).
8. Add a portal tile: one entry in `portals` in `overyondr-website-v1/src/pages/portal.astro` (if it was announced, move
   it out of `comingSoon` there).
9. Header: Yondr logo → `https://overyondrdev.com/`, sticky header, person fields with the picker.
10. Update this handbook ([Platform map](02-platform-map.md), [Portals guide](04-portals-guide.md)) and
    `docs/OPERATIONS.md` §1.

## Add staging and end-to-end tests to a portal

The recipe from the pilot (Marketing Requests, December 2026; copy from `Overyondrdev/marketing-request-portal`, the
files named below). Background: [Platform guide §9](../PLATFORM.md#9-staging-and-test-sign-in).

**1. Staging resources** (names: `<worker>-staging`, `staging-<name>.overyondrdev.com`):
- `npx wrangler d1 create <db>-staging` and `npx wrangler r2 bucket create <bucket>-staging` (and KV if the portal
  uses it). Never copy production data into them.
- In the Wrangler config, an `env.staging` block: `workers_dev: false`, `preview_urls: false`, its own `routes`
  (custom domain `staging-<name>.overyondrdev.com`), **all** `vars` repeated (they aren't inherited) plus
  `STAGING: "1"` and `STAGING_TEST_JWK`, its own D1/R2 bindings, `triggers: { crons: [] }`, email off.
- `scripts/check-staging.mjs` + `scripts/staging-rules.mjs` into `npm run check`: fail if production vars contain
  `STAGING`/`STAGING_TEST_JWK`, or staging shares the production name, host, database or bucket, or sends email.

**2. Staging code**, all behind `env.STAGING === '1'` (pilot: `src/lib/staging.ts`, `src/lib/test-people.js`):
- the fictional test people with roles (requester, approver/manager, the tool's working role, admin);
- the test sign-in: verify the `yondr_test_session` cookie with the unchanged `session.js` and `STAGING_TEST_JWK`;
  `POST /__staging/test-login` (CI key or real owner) mints one with the `STAGING_TEST_PRIVATE_JWK` secret;
- `POST /__staging/reset` (CI key): empty every table except the CI keys, empty the bucket, recreate the test people;
- email: where the tool sends mail, write it to a staging Outbox table instead and show it at `/__staging/outbox`;
- the ribbon on every HTML page; the Staging tools page (`/__staging/`: act as a test person, create/revoke CI keys);
- in production every `/__staging/` path is a 404. Unit tests for all of this (pilot: `test/staging.test.ts`).
- Staging-only tables are created by staging code (`CREATE TABLE IF NOT EXISTS`), not by a migration, so production's
  database doesn't change.

**3. Keys and secrets** (the session does this): generate an ES256 key pair locally; public JWK (with its own `kid`,
e.g. `yondr-staging-test-<date>-<random>`) into `env.staging.vars.STAGING_TEST_JWK`; private JWK with
`npx wrangler secret put STAGING_TEST_PRIVATE_JWK --env staging` (piped from a file, never printed; delete the file
after). `OWNER_EMAILS` as a staging secret if the tool has one. Never `RESEND_API_KEY` or a webhook on staging.

**4. Deploy and open it**: `npm run deploy:staging` (staging migrations, then the staging Worker, then
`scripts/after-staging-deploy.mjs`). A Worker that serves Workers **static assets** can't upload them from a cloud
session: deploy staging without the `assets` block and bundle what it needs (Christmas cards: `scripts/deploy-staging.mjs`).
Then:
- add the host to the Access Bypass app "Yondr sites (Google sign-in)" (API: GET the app, append
  `{type: 'public', uri: host}` to `destinations`, PUT it back with the same policy ids; never touch policies);
- Ops: `GATE`, `EXPECTED_INVENTORY` (Worker, D1, R2), `WORKERS` in `yondr-ops/src/checks.js` (small PR);
- check signed out: `/` → 302 to the sign-in page, API → 401, `/__staging/reset` without a key → 403;
- no `SITES` entry in `auth/src/pages.js` is needed: the sign-in page names an unlisted host by its address;
- `npm run seed:staging` (pilot: `scripts/seed.mjs`, the same fictional data as `seed:local`).

**5. End-to-end tests** (pilot: `e2e/`, `@playwright/test` as a dev dependency with the reason in the PR):
- `global-setup.mjs` resets staging; `helpers.mjs` refuses any host that isn't `staging-*.overyondrdev.com`;
- one spec for the main journey through the real UI, one person at a time; one for permissions (UI and API), signed
  out, and "the live site refuses a test session";
- `.github/workflows/e2e-staging.yml`: `workflow_dispatch`, `repository_dispatch` (`staging-deployed`), a weekday
  schedule; actions pinned by SHA; `--trace off`; skipped with a notice while `STAGING_TEST_SESSION_KEY` is missing;
  `concurrency` so two runs never reset staging at once; re-seed afterwards.
- Run it once from the session with a CI key the session created for itself (insert its SHA-256 into
  `staging_test_keys` with `wrangler d1 execute <db>-staging --remote --env staging`), then **revoke that key**.

**6. Docs and hand-over**: the repo's README "Staging", CLAUDE.md ("staging first"), PR template checkbox; this
handbook ([02](02-platform-map.md), the approvers table in [08](08-how-we-work.md#approvers-per-portal),
[11](11-status-and-roadmap.md)), `docs/PLATFORM.md` §1 and `docs/OPERATIONS.md` §1. Then the **one owner step**: the
CI key from the Staging tools page into the repository secret `STAGING_TEST_SESSION_KEY`
([Platform guide §9](../PLATFORM.md#9-staging-and-test-sign-in)).

## Check Cloudflare seats (owner)

We never use Cloudflare Access seats ([why](03-sign-in-and-access.md)). To check, or to clear any that appear:
1. Cloudflare dashboard → **Zero Trust** → **Team & Resources → Users** (older layout: **My Team → Users**).
2. The seat count must read **0 used**. If it doesn't, sort by **Seat usage**, tick everyone with a seat →
   **Update status → Remove seat**. Removing a seat signs no one out of our sites and deletes nothing.
3. Find out why a seat was used: **Zero Trust → Logs → Access** shows the host. Every overyondrdev.com Access rule must
   be **Bypass**; Ops raises a high alert when one isn't.

Agents can't do this: the Cloudflare connection used by sessions has no access to Zero Trust users.

## Add a person field

Use the picker: script tag + `data-people` + CSP. See [People directory](05-people-directory.md#adding-the-picker-to-a-field-developers-and-agents).

## Server errors alert (`error_rate`) or a database check fails

1. Open the alert's link (Ops → **Errors**): which Worker, how many 5xx, since when, and the first line of the error.
   Two errors in 15 minutes are enough to alert, even on a quiet portal (the Asset Library incident of 4 Dec 2026 was
   two 500s in five requests).
2. Cloudflare → Workers → the Worker → **Logs** shows every failing request. `D1_ERROR: internal error` that stops by
   itself is a database blip: the portal should retry it (see asset-library PR #11); if it doesn't, fix it there.
3. Started right after a deploy? **Roll back** (below). A `deep:*` / `db:*` check failing means the database doesn't
   answer at all: check Cloudflare status and the D1 dashboard. Staging Workers show here but never page anyone.
4. A new portal: give it a token-only `GET /api/ops/health` (as in the ad library, requests and cards), a token pair
   (below), then one line in `DEEP` in `yondr-ops/src/checks.js`. A `deep:*` check that answers **401** means the two
   halves of its token pair differ: set both again (below).

## Roll back a bad deploy

- **Fastest:** Ops → **Deploys** → the Worker → **Roll back** (owners; confirmed and audited).
- Or Cloudflare → Workers → the Worker → Deployments → previous version → *Rollback*.
- Then fix forward with a pull request. A rollback isn't the end state.

## Restore a database from backup

1. **(owner)** Decide which database and which date (Ops → Backups lists them).
2. Restore into the scratch database `yondr-ops-restore-drill` first and check it (that is what the monthly drill
   does).
3. Restoring over a **live** database deletes newer data: **owner approval required**, and take a fresh backup first.
   Steps: `yondr-ops` README "Backups → Restore".
4. If the main Cloudflare account (or its backups) is unavailable: download the newest copy from the **offsite**
   bucket `yondr-backups-offsite` in the second Cloudflare account, decrypt it with the key the owner kept
   (`node scripts/decrypt-offsite.mjs` in `yondr-ops`), then continue as above. Steps: `yondr-ops` README "Restore from
   the offsite copy".

## Rotate a key

Ops → **Keys** shows where each key lives and its notes.

1. Create the new key at its source (Google Cloud, Cloudflare, Resend, Claude Console, GitHub).
2. Put it in place: Cloudflare → Worker → Settings → Variables and Secrets (type **Secret**), or GitHub org secrets.
3. Revoke the old key.
4. Update the expiry date in Ops → Keys.

Never paste keys into chat, email or files.

### Ops deep-check tokens

Four pairs, each one random value on two Workers (Ops → Keys lists them, names only):

| On `yondr-ops` | On the portal's Worker | Check |
| --- | --- | --- |
| `ASSETS_OPS_READ_TOKEN` | `OPS_READ_TOKEN` on `yondr-asset-library` | `deep:assets` |
| `ADS_OPS_HEALTH_TOKEN` | `OPS_HEALTH_TOKEN` on `yondr-ad-portal` | `deep:ads` |
| `REQUESTS_OPS_HEALTH_TOKEN` | `OPS_HEALTH_TOKEN` on `yondr-marketing-requests` | `deep:requests` |
| `CARDS_OPS_HEALTH_TOKEN` | `OPS_HEALTH_TOKEN` on `yondr-christmas-cards` | `deep:cards` |

To rotate one pair, set both halves straight after each other (the check fails until they match), from a shell, never
printing the value:

```sh
T=$(openssl rand -hex 32)
printf %s "$T" | npx wrangler secret put OPS_HEALTH_TOKEN --name yondr-ad-portal
printf %s "$T" | npx wrangler secret put ADS_OPS_HEALTH_TOKEN --name yondr-ops
unset T
```

Then wait for the next 5-minute run: the check shows fine again in Ops. Staging Workers have no token (their endpoint
always answers 401).

## The people directory isn't updating

1. Ops → Overview → "People directory": read the error.
2. "Not updated for 13 hours": if Ops says the source is the **owner's connection**, the scheduled task "overyondrdev.com
   people directory refresh" didn't run or the owner's Google Sheets connection was disconnected: reconnect Google
   Sheets in Claude (Settings → Connectors) or ask the hub session to run the import. If the source is the **service
   account**, check `yondr-auth`'s cron and logs (Cloudflare → Workers → yondr-auth → Logs). ("Not set up" means
   neither has loaded it yet.)
3. "Couldn't read the sheet (403/404)": the sheet isn't shared with the service account, or the Sheets API is off.
4. "Not applied: N people would have been removed": check the sheet's filters and sorting. The update applies once
   the sheet is complete again.

## Email isn't arriving

1. Ops → Alerts → **Send test alert**, then check Alerts → log (sent / failed).
2. Sent but not received at work: the company's Gmail is filtering it. IT adds `overyondrdev.com` to approved
   senders (Admin console → Apps → Google Workspace → Gmail → Spam, phishing and malware → Spam).
3. Failed: check the Resend key on the sending Worker, and the Resend dashboard's logs.

## Publish the handbook to Drive

The master copy is `docs/handbook/` in `overyondr-website-v1`. The Drive copies (folder **OverYondrDev →
Handbook**) are generated from it:
1. Each chapter is converted to a Word file with its images: `pandoc <chapter>.md -o <chapter>.docx
   --resource-path=docs/handbook`.
2. It is uploaded into the Handbook folder as a Google Doc, replacing the previous version of that chapter.
3. The *00 · START HERE* index doc lists every chapter with its link.
4. `docs/handbook/drive.json` records the folder and each chapter's Google Doc id. Update it when a chapter is
   re-published as a new doc, and move the old doc to the bin.
5. Point the index doc's chapter link at the new doc (edit the link in place; the index's own id and URL never
   change).

The hub session does this **once a day at most, in one batch** (owner, 29 Nov 2026: as few Google approvals as
possible), after any handbook change, and checks it daily. Don't edit the Drive copies by hand.

## Approve extra auto-fix spend (owner)

Ops → Auto-fixes → **Spend** → Approve (up to $100 at a time, audited). If the month's approvals go above $10 extra,
raise the Claude Console limit too.
