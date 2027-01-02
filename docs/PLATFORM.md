# overyondrdev.com platform guide

> Part of the [overyondrdev.com Handbook](handbook/README.md), the single source of truth. This page is the deep
> technical reference for sign-in, deploys and Cloudflare.

How Yondr's preview sites and internal tools on `overyondrdev.com` fit together, how people sign in, how things
deploy, and what we learned the hard way. **Read this before changing sign-in, deploys, DNS, Cloudflare settings or
adding a site.** Each repository's CLAUDE.md points here.

## 1. What runs where

All in Cloudflare account `3fac6c19097c5692e17198cffa818085`. Every site is a Worker on a custom domain.

| Host | Worker | Code | Deploys |
| --- | --- | --- | --- |
| `overyondrdev.com`, `www`, `v1` | `overyondr-website-v1` | this repo (`src/`) | **Workers Builds** on merge to `main` (PR + **build** check required) |
| `v2` | `overyondr-website-v2` (the redesign; own sign-in check) | repo `Overyondrdev/overyondr-website-v2` (moved out of `v2/` here) | Workers Builds from that repo |
| `assets` | `yondr-asset-library` (Asset Library: DAM; D1, private R2, Images binding) | repo `Overyondrdev/asset-library` | `npm run deploy` (bundled; see its README) |
| `staging-assets` | `yondr-asset-library-staging` (**staging twin**: fictional data, test sign-in, emails in an Outbox, Images cap 100; §9) | same repo, `env.staging` in `wrangler.jsonc` | `npm run deploy:staging` |
| `ads` | `yondr-ad-portal` | repo `Overyondrdev/digital-ads-portal` (moved out of `ad-portal/` here) | see that repo's README |
| `staging-ads` | `yondr-ad-portal-staging` (**staging twin**: fictional data, test sign-in, Slack in an Outbox; §9) | same repo, `[env.staging]` in `wrangler.toml` | `npm run deploy:staging` |
| `cards` | `yondr-christmas-cards` | repo `Overyondrdev/christmass-cards` (moved out of `apps/christmas-cards/` here) | Workers Builds from that repo |
| `staging-cards` | `yondr-christmas-cards-staging` (staging twin, §9) | repo `Overyondrdev/christmass-cards` | `npm run deploy:staging` |
| `staging-feedback` | `yondr-feedback-staging` (**staging twin**: fictional data, test sign-in, test page with the widget, emails in an Outbox, no Ops; CORS only for `staging-*`; §9) | repo `Overyondrdev/yondr-feedback`, `env.staging` in `wrangler.jsonc` | `npm run deploy:staging` |
| `auth` | `yondr-auth` (the sign-in) | this repo, `auth/` | `npx wrangler -c wrangler.jsonc deploy` in `auth/` |
| `requests` | `yondr-marketing-requests` | repo `Overyondrdev/marketing-request-portal` | `npx wrangler deploy` (migrations first: `npm run deploy`) |
| `staging-requests` | `yondr-marketing-requests-staging` (**staging twin**: fictional data, test sign-in, no email; §9) | same repo, `env.staging` | `npm run deploy:staging` |
| `ops` | `yondr-ops` (monitoring, alerts, backups, auto-fix log; D1 `yondr-ops`, R2 `yondr-ops-backups`) | repo `Overyondrdev/yondr-ops` | `npm run deploy` (bundled; see its README) |
| `feedback` | `yondr-feedback` (feedback tool: widget, API, admin; D1 `yondr-feedback`, KV, AI) | repo `Overyondrdev/yondr-feedback` | `npm run deploy` (bundled; see its README) |

Everything else in the `overyondrdev.com` DNS zone is mail (Resend: `resend._domainkey`, `send`; Cloudflare Email
Service: `cf-bounce*`; `_dmarc` with `p=reject`). Don't change those records.

`overyondr.com` itself is still on Squarespace. Nothing here may add `overyondr.com` routes before the cutover.

## 2. Sign-in: the Yondr Google sign-in (no Cloudflare Access seats)

**Rule: every `*.overyondrdev.com` site checks the Yondr Google sign-in itself.** Cloudflare Access is set to
**Bypass** for these hosts and plays no part in signing people in.

How it works:
1. A site sees no valid `yondr_session` cookie → redirects to `https://auth.overyondrdev.com/login?return=<url>`.
2. That page (`auth/src/pages.js`) says which site you're going to and what happens; **Continue with Google** starts
   Google sign-in (`/login/google`, OpenID Connect with PKCE, state and nonce).
3. `auth` accepts only **verified Google Workspace** accounts whose Workspace (`hd`) and email are `overyondr.com`, then
   sets `yondr_session`: an ES256-signed token, 12 hours, cookie for `.overyondrdev.com` (HttpOnly, Secure, Lax).
4. Each site verifies it with its copy of `auth/src/session.js` and the public key in its `YONDR_AUTH_PUBLIC_JWK`
   variable. Copies: `src/worker/yondr-session.js` (here; CI compares it with `auth/src/session.js`), and one in each
   other site's repository (`digital-ads-portal`, `christmass-cards`, `marketing-request-portal`). When
   `auth/src/session.js` changes, update every copy.

The Google client is an **Internal** OAuth app in Google Cloud project `overyondrdev-sign-in`; its ID and secret are
secrets on `yondr-auth` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), with `SESSION_PRIVATE_JWK` (the signing key).
Details and key rotation: `auth/README.md`. Estate inventory, session rules and risks: `docs/OPERATIONS.md`. How the switch from Access was done: `auth/CUTOVER.md`.

One site also has guests: the Brand Schedule (`schedule.`) signs in its one external guest by email address on its
own `/signin` page, with a host-only cookie that no other site receives. It is the owner's decision; see handbook 03
"The one exception". Its signed-out pages redirect to that `/signin` page (which links to the Yondr sign-in), not
straight to `auth.overyondrdev.com`.

No site accepts a Cloudflare Access token any more: the Yondr session is the only way in (the last fallbacks were
removed in November 2026, risk R8).

### Adding a new site (checklist)
1. Put it on its own subdomain as a Worker with `workers_dev: false` and `preview_urls: false`.
2. Copy `auth/src/session.js` into it unchanged; set `YONDR_AUTH_PUBLIC_JWK` (copy it from any site's config) and
   `ALLOWED_EMAIL_DOMAINS = "overyondr.com"`.
3. Check the session on **every** request, including static files (use `run_worker_first: true`, or bundle the files
   into the Worker). Pages: redirect to `loginUrl(request)`. APIs: answer 401 JSON. Sign-out links:
   `https://auth.overyondrdev.com/logout?return=<site>`.
4. Add the site's name and one-line purpose to `SITES` in `auth/src/pages.js` (shown on the sign-in page).
5. Deploy, then add the hostname to the Access application **"Yondr sites (Google sign-in)"** (Bypass).
   (Optional since 27 Nov 2026: the wildcard application is Bypass too, so no host ever costs a seat. It also means
   **Access no longer protects a new host**: the site's own session check is the only lock, so do step 3 before the
   host goes live, and add the host to `GATE` in `Overyondrdev/yondr-ops` `src/checks.js` so Ops alerts within 5
   minutes if it is ever reachable signed out.)
6. In an Incognito window: the site sends you to the sign-in page, comes back after Google, and a personal Gmail is
   refused.

### If sign-in breaks
- Roll back on any host: Zero Trust → Access → Applications → "Yondr sites (Google sign-in)" → policy Action
  **Allow**, Include **Emails ending in** `@overyondr.com`. Access logins return at once (and cost seats again).
- "Use your Yondr account" for real staff: the Workspace's primary domain isn't `overyondr.com` → set
  `ALLOWED_WORKSPACE_DOMAINS` on `yondr-auth` (the log line `sign-in refused … hd=…` shows the value).
- Google "app blocked by administrator": a Workspace admin marks `Yondr (overyondrdev.com)` as Trusted (admin.google.com
  → Security → API controls → App access control).

## 3. Cloudflare Access and seats: what we learned

- **Every distinct email that signs in through Access uses a Zero Trust seat** for the month, whichever login method
  (one-time code, Google, …). Plus-addresses (`chad+test@`) are separate people. Being a Yondr employee doesn't matter.
- The account is on **Zero Trust Standard** with **1 seat bought**; 25 people signing in through Access hit the limit
  ("Your Cloudflare Access organization has used all of its available seats") and blocked everyone else.
- **Bypass** policies don't authenticate, so they use no seats. That's why sign-in moved into our Workers.
- Access applications match the **most specific** hostname/path. The wildcard app "overyondrdev.com (Yondr website
  dev)" (`*.overyondrdev.com`) is **Bypass** (owner decision, 27 Nov 2026: never use Access seats anywhere). It used
  to be Allow, as a safety net for hosts not yet in a Bypass app. **Never set any overyondrdev.com Access policy back to
  Allow**: that charges a seat per person again. The safety net is now each site's own session check plus Ops' sign-in
  checks (`GATE`, `site_exposed` alert).
- Target state: Zero Trust → Overview shows **0 of 1** seats used. If it creeps up, someone is reaching a host that is
  still behind Access: find it (Zero Trust → Logs → Access) and add it to the Bypass app (after it checks the session).
  "Remove inactive users from seats" is set to 1 month. The seats left over from the old Access sign-in codes were
  removed by the owner on 30 Nov 2026 (Zero Trust → Team & Resources → Users → select → Update status → Remove seat;
  see the handbook's Runbooks).

## 4. Deploying: what we learned

- **Serving your own static files: compare ETags weakly** (2 Jan 2027). Cloudflare turns a strong ETag into
  `W/"…"` when it compresses a response, and the browser sends that back in `If-None-Match`. An exact string match
  never matches, so the file downloads again on every visit. Use `etagMatches()` (strip `W/`, allow a list or `*`), as
  every portal now does, and always send an ETag with `no-cache` files (without one the browser can't revalidate).
- **The website repo's `main` is protected**: changes need a pull request and the **build** check. Merges deploy via
  Workers Builds. The **"Workers Builds: overyondr-website-v1"** check on pull requests always fails (branch preview
  upload: "name … must match the name of your Worker"); it isn't required and doesn't affect production.
- **From a Claude cloud session, `wrangler deploy` can't upload Workers static assets** (the asset-upload step gets a
  401 through the session's proxy). So the ad library, Christmas cards and marketing requests **bundle their files into
  the Worker script** (each repo's build step) and deploy fine from anywhere. The website uses static assets
  and deploys only through Workers Builds.
- `wrangler deploy` **replaces dashboard plain-text variables** with what's in the config: keep every variable in
  `wrangler.jsonc`/`wrangler.toml`. Secrets survive deploys; set them with `npx wrangler secret put NAME` or the
  dashboard (type **Secret**).
- `wrangler types` reads `.dev.vars`: move it aside first, or local values end up in the generated types.
- Local `wrangler dev` rewrites every request's host to the first route, so host-based logic can't be tested locally
  with a Host header; and Workers AI bindings need remote mode (use a temporary config without the binding to test).

## 5. Secrets, privacy and repositories

- Never commit secrets or personal email addresses. Owner/admin lists are secrets (`OWNER_EMAILS`). Tests and seed
  data use fictional `@overyondr.com` people.
- **Ops deep-check tokens** (names only; values never in chat, files or commits): `OPS_HEALTH_TOKEN` on
  `yondr-ad-portal`, `yondr-marketing-requests`, `yondr-christmas-cards`, `yondr-tasks`, `yondr-schedule` and
  `OPS_READ_TOKEN` on `yondr-asset-library`, each paired with `ADS_`/`REQUESTS_`/`CARDS_`/`TASKS_`/`SCHEDULE_OPS_HEALTH_TOKEN` and
  `ASSETS_OPS_READ_TOKEN` on `yondr-ops`. They open
  only the token-only `GET /api/ops/health` (`/api/ops/usage` on assets): no session, no personal data, 401 otherwise.
  Rotation: handbook 09 "Rotate a key".
- `DEV_EMAIL` (sign in as someone without Google) is **local only** (`.dev.vars`); it must never be set on a deployed
  Worker: it would skip sign-in.
- All five repositories (`overyondr-website-v1`, `overyondr-website-v2`, `marketing-request-portal`,
  `digital-ads-portal`, `christmass-cards`) are **public** on GitHub, and stay public
  for now (decision: GitHub free plan). So treat every commit as published: no secrets, no personal email addresses,
  no client data, no internal-only notes; IDs and public keys are fine.

### Cloudflare security settings (zone overyondrdev.com; set 25 Dec 2026)

- **Always Use HTTPS: on.** `http://` addresses get a 301 to `https://` before any Worker runs.
- **Minimum TLS version: 1.2.** TLS 1.0 and 1.1 are refused.
- **HSTS: on**, max-age 6 months, include subdomains, nosniff (not preload: preload is hard to undo). Every response on
  every host carries `Strict-Transport-Security` and `X-Content-Type-Options: nosniff`, the sign-in redirects included.
- SSL mode Full; TLS 1.3, HTTP/3 and Brotli on.
- Not yet on (needs an owner click; the connected token has no Transform Rules permission): **Rules → Settings → Managed
  Transforms → "Add security headers"**, which adds the remaining browser headers to responses that don't set them.
- Yondr Ops watches all of this hourly (`cf:posture:zone`, `web:posture:headers`, `web:posture:speed`; its README
  "Security and speed posture") and raises `config_drift` if anything weakens. Don't change these settings without
  updating this section and the Ops check.

## 6. Email

**Rule (owner, 27 Nov 2026): all email sent from overyondrdev.com goes through Resend.** Each sending Worker has its own
Resend API key (sending access, domain `overyondrdev.com`) in a secret named `RESEND_API_KEY`, so one key can be
revoked without touching the others. Don't add Cloudflare Email Service (`send_email`) or any other provider.

| Sender | Used by | Service | Notes |
| --- | --- | --- | --- |
| `marketing@overyondrdev.com` ("Yondr Marketing") | marketing requests notifications | **Resend** (secret `RESEND_API_KEY`, `EMAIL_ENABLED` on) | No inbox: most emails reply to the person who acted. |
| `alerts@overyondrdev.com` ("Yondr Ops") | ops alerts and digests | **Resend** (secret `RESEND_API_KEY` on `yondr-ops`) | No inbox. |
| `ads@overyondrdev.com` ("Yondr Ad Library") | ad library review emails and the daily review reminder | **Resend** (secret `RESEND_API_KEY` on `yondr-ad-portal`; nothing is sent until it is set) | No inbox: replies go to the person who acted. Needs the Gmail approved-senders exception like `alerts@`/`marketing@`. |
| `assets@overyondrdev.com` ("Yondr Asset Library") | Asset Library notifications (review, published/returned, requests, rights expiring) | **Resend** (secret `RESEND_API_KEY` on `yondr-asset-library`; nothing is sent until it is set) | No inbox: replies go to the person who acted. Needs the Gmail approved-senders exception like `alerts@`/`marketing@`. |
| `tasks@overyondrdev.com` ("Yondr Tasks") | Yondr Tasks: an email only when something needs you (assigned, @mentioned) and is still unread after 10 minutes, outside quiet hours; optional daily digest | **Resend** (secret `RESEND_API_KEY` on `yondr-tasks`, set at launch; nothing is sent until it is set; staging keeps an Outbox) | No inbox. Needs the Gmail approved-senders exception like `alerts@`/`marketing@`. |
| `cards@overyondrdev.com` | Christmas cards | Cloudflare Email Service today → **moving to Resend** (cards repo) | The `cf-bounce` records can go once cards has moved (ask first: DNS). |

`overyondrdev.com` has DMARC `p=reject`; Resend's DKIM (`resend._domainkey`) satisfies it.

## 7. Testing

- **Plus-addresses (`chad+test@overyondr.com`) can't sign in any more.** They worked with Access, which only emailed a
  code to the address; Google signs in real Workspace accounts only. To test other roles on the live sites, give a
  colleague the role (marketing portal: People & routing), or create dedicated test users in Google Workspace (each is a
  Workspace licence). The marketing portal's old `chad+…` test people can be switched off there (Active toggle).
- **On a staging twin** (§9) you can act as fictional test people with any role, and the end-to-end tests do the same.
  This is the way to test roles without real colleagues or Workspace licences.
- Locally: `DEV_EMAIL` in `.dev.vars`, plus an `X-Dev-Email` header to act as someone else (marketing portal, ad library).
- After any sign-in change, check in Incognito: a signed-out visit lands on the sign-in page for the right site; signed
  in, every site opens; a personal Gmail is refused; APIs answer 401 when signed out.

## 8. People fields: always the directory picker

**Rule (owner, 27 Nov 2026): every field where someone enters a Yondr person — assignee, approver, watcher, owner,
reviewer, rep, admin, user, alert recipient — now and in future, uses the shared directory picker.** Typing shows the
few relevant people (name and title, at most 6), never a long list. Data comes from the Yondr Team Contact List sheet
via `auth.overyondrdev.com` (`auth/README.md` "People directory"); no site keeps its own copy of the staff list.

How to add it to a field:
1. Load the script once per page: `<script src="https://auth.overyondrdev.com/people-picker.js" defer></script>`.
2. Mark the field: `<input type="email" data-people>` (it gets the person's email). Options: `data-people-fill="name"`
   (it gets the name), `data-people-external` (also accepts addresses outside the directory, e.g. owners adding a
   guest), `data-people-team="Design"` (only suggests people in that team; comma-separate several; capitals ignored;
   ignored until the directory has teams). Fields rendered later by JavaScript are picked up automatically.
3. CSP: allow `https://auth.overyondrdev.com` in `script-src` and `connect-src`. No inline styles are needed.
4. To fill a name field too, or add the person straight away, listen for `people:select` (`event.detail` =
   `{ name, email, title, team, manager }`; team and manager are `""` until the sheet has those columns; it bubbles).
   `input` and `change` also fire. Suggestions show "Name" over "Title · Team · email". The suggestion list is set in
   the page's brand text font (`--font-text` from `yondr-type.css`, i.e. Milling) and falls back to Inter Tight; it
   never loads a font itself (handbook 13 "Brand type").
5. Keep server-side validation as it is (work emails only where the field requires it). The picker helps people
   type; it doesn't replace checks.

**Department and vertical (13 Dec 2026).** The directory itself only carries title, team and manager. Marketing
Requests works out each person's vertical (Education, Entertainment, Commercial, Special Events, or Inside Team) and
pre-fills their department from those (team → job title → reporting line), with rules stored as data in its People &
routing (marketing-request-portal README "Vertical and department"). Other portals that need a person's department or
vertical should reuse those rules (`public/js/shared/departments.js` there), not keep a second list. The sheet has no
Team column yet; when HR adds one (header `Team` or `Department`), use the names from that list.

Teams come from the sheet's optional `Team` column (`GET https://auth.overyondrdev.com/api/people/teams` lists them
with counts). Rules that route or approve should name a team (`team:Design`) or a person (`person:<email>`), never a
hard-coded list of people (handbook 05, "Teams, managers and approvers").

**Profile photos (avatars).** At sign-in, `auth` keeps each person's Google profile photo (verified Yondr accounts
only; never in the session). `GET https://auth.overyondrdev.com/api/people/photos?emails=a,b` answers
`{ photos: { email: url } }` (signed in only, credentialed CORS like the rest of the directory), and `/api/people` and
`/api/people/lookup` carry a `photo` field (`""` when there is none). Fields are only ever added, so the picker
contract is unchanged. **Portals use the UI kit's `yondr-avatar.js`** (handbook 13 "UI kit": photo, else first and
last initials on a brand tint); it does the steps below. By hand (Marketing Requests did it first: `public/js/lib/ui.js`
`avatar()` and `public/js/lib/photos.js`):
1. Fetch the map once per page load from the browser (`credentials: 'include'`; `connect-src` already allows the auth
   host). Cache it for the session at most; on any error carry on without photos.
2. Render `<img src="<photo>" alt="" referrerpolicy="no-referrer" loading="lazy">` inside the existing initials
   avatar, so the initials in a coloured circle show while it loads, when there is no photo (people who haven't signed
   in since 11 Dec 2026, staging's fictional people) and if it fails (remove the image on `error`). Give the avatar
   the person's name as its text alternative, or hide it (`aria-hidden`) when the name is written next to it.
3. CSP: add exactly `https://lh3.googleusercontent.com` to `img-src`. `no-referrer` keeps the page's address from
   Google.

Don't add `<datalist>`s or custom staff dropdowns for people fields; replace any you find. Exception (owner, 30 Nov
2026): a **filter** over existing records may be a dropdown of the people who appear in that data (e.g. Christmas
cards' "Added by" filter), since it lists only those few people, with counts.

## 9. Staging and test sign-in

**Every change goes to staging first** (handbook [08](handbook/08-how-we-work.md#every-change-goes-to-staging-first)).
A portal's **staging twin** is the same code deployed a second time, next to the live one, with nothing in common
with it except the code. Pilot: Marketing Requests (December 2026). How to add one to another portal:
[Runbooks](handbook/09-runbooks.md#add-staging-and-end-to-end-tests-to-a-portal).

| | Live | Staging twin |
| --- | --- | --- |
| Host | `<name>.overyondrdev.com` | `staging-<name>.overyondrdev.com` |
| Worker | `<worker>` | `<worker>-staging` (Wrangler environment `staging`, `wrangler deploy --env staging`) |
| Data | its D1 and R2 | its **own** D1 and R2 (`…-staging`), **fictional people and data only**, reset by the tests |
| Sign-in | Yondr Google sign-in | the same, **plus** the test sign-in below |
| Email | Resend | **never sent**: kept in the staging **Outbox** page; no Resend key, no Slack, no crons |
| Looks | normal | red **STAGING · test data** ribbon on every page, `[STAGING]` in the tab title |

Everything staging-only sits behind one flag, `STAGING = "1"`, which only the `staging` environment in the Wrangler
config sets. Same rules as any site: `workers_dev`/`preview_urls` false, the session check on every request, listed in
the Access Bypass app and in Ops' `GATE` (signed-out visits must still go to the sign-in page).

### The test sign-in (staging only)

The end-to-end tests have to sign in as a requester, a manager, a marketing person and an admin. Real Google accounts
can't be scripted, and `session.js` must stay byte-identical, so:

1. **A second key pair, for staging only.** Its public key is the variable `STAGING_TEST_JWK` in the staging
   environment; its private key is the staging Worker secret `STAGING_TEST_PRIVATE_JWK`. Its `kid` differs from the real
   sign-in key's.
2. **A test session is an ordinary session token** (same claims as a real one) in its own cookie,
   `yondr_test_session`, set for the staging host only. The Worker checks it with the **unchanged** `session.js`
   (`verifySession(token, { YONDR_AUTH_PUBLIC_JWK: env.STAGING_TEST_JWK, … })`), and only when `STAGING = "1"`. A small
   wrapper outside `session.js` (`src/lib/staging.ts`) does this; a real `yondr_session` still works as usual.
3. **Only the fictional test people** (`src/lib/test-people.js`, e.g. `sam.requester@overyondr.com`) are accepted.
4. **Who gets a test session** (`POST /__staging/test-login`): the tests, with a **CI key** in the `X-Staging-Key`
   header; or an owner signed in with their own Google account, from the **Staging tools** page (`/__staging/`, *Try
   it as someone else*, 2 hours).
5. **CI keys** are created by an owner on the Staging tools page (*Create a CI key*). The key is shown once; only its
   SHA-256 fingerprint is stored (in the staging database). Owners can revoke keys there. The same key lets the tests
   reset staging (`POST /__staging/reset`: empty the staging database and bucket, recreate the test people).

**Why production can never accept a test session:**
- production has no `STAGING` flag and no `STAGING_TEST_JWK`, so the test check never runs there; `npm run check`
  (`scripts/check-staging.mjs`) **fails the build** if either ever appears in the production part of the config, and
  unit tests cover it;
- the live Worker only reads `yondr_session`, verified against the real sign-in key; a test token has another key and
  `kid`, so it fails there too (the end-to-end tests check this against the live site every run);
- every `/__staging/` path is a plain 404 in production;
- the private key exists only as a staging Worker secret, and the test people have no Google accounts.

**The one owner step per portal (browser only):** open `https://staging-<name>.overyondrdev.com/__staging/` signed in
with your own account → **Create a CI key** → the page shows it once with a link to the repository's GitHub form →
**Settings → Secrets and variables → Actions → New repository secret**, name `STAGING_TEST_SESSION_KEY`, paste, *Add
secret*. Nothing is pasted into chat. Until then the end-to-end workflow is skipped with a notice.

### End-to-end tests

Playwright tests in the portal's repository (`e2e/`, `npm run e2e:staging`): they reset staging, then walk the main
journeys through the real UI as each role, and check permissions (people can't see others' work, non-admins can't open
admin pages, signed out = sign-in page / 401, the live site refuses a test session). The GitHub Actions workflow
`e2e-staging.yml` runs them after every staging deploy (`npm run deploy:staging` sends a `staging-deployed` event),
nightly on weekdays and on demand, with actions pinned by SHA and traces off, then re-seeds the sample data.

## 10. Hub API: one home across the portals

The Yondr home (`overyondrdev.com`, live since 13 Dec 2026; `/home-next` 301s there) shows each person what needs
them in every portal. It is fed by the **hub** in the Dev Portal Worker (`src/worker/hub.js`). The hub lives there,
not in `yondr-auth`, so that a hub problem can never stop sign-in.

**The hub's own API** (signed in, `GET` only, `cache-control: private, no-store`; signed out: 401 JSON):

| Path | Answers |
| --- | --- |
| `/api/hub/me?tz=` | `{ email, name, first, title, photo, simple, apps: [{ id, label, url, icon, group, role, count, countLabel }], needs_you, roles, status, partial }`. The apps are the sidebar: only those the person can use; a requester (`simple`) gets Requests, the Asset Library, Website review and the extras |
| `/api/hub/inbox?tz=` | `{ today, needs_you: [item], flow: { stages: [{ id, items, you }], off }, total, week, upcoming, pulse, partial }`. `needs_you` is in the order to do it: late, then due today, then approvals, reviews, questions, tasks, then oldest first |
| `/api/hub/search?q=` | `{ q, groups: [{ id, label, results: [{ type, id, title, subtitle, url }] }], partial }`: Dev Portal pages, each portal's results, and people from the directory |

`item` = `{ key, portal, source, id, kind, title, label, url, stage, action, at, due, from, from_name, late, you }`.
Every link is checked: only https on `*.overyondrdev.com`, or a path. Anything else becomes the portal's home.

Credentialed CORS is allowed for `https://*.overyondrdev.com` only (the feedback tool's rule), so another portal's
Cmd/Ctrl+K can ask. The preflight is answered before the sign-in check and says nothing about a person.

**How the hub asks the portals:** each portal exports a named entrypoint `Hub`. The V1 Worker has a service binding to
each one (`wrangler.jsonc`: `HUB_REQUESTS`, `HUB_TASKS`, `HUB_ASSETS`, `HUB_ADS`, `HUB_FEEDBACK`, `HUB_SCHEDULE`, with
`"entrypoint": "Hub"`). A named entrypoint can be reached **only** through such a binding. On every portal's public
host, `/api/hub/*` answers 404, even for someone signed in.

The hub forwards the person's own `yondr_session` cookie and nothing else. Each portal then answers as that person,
with its own rules: Requests uses `canView` and Home's queries; the Asset Library `canSee`; the Ad Library `visibleAds`;
Tasks `visibleProjects`; the Brand Schedule members only; Feedback only the person's own items unless they are an admin.

- **Timeouts:** each call has 1.5 s. A slow or failing portal drops out quietly: its id goes in `partial`, the page
  says so in one line, and the rest works.
- **Cache:** 30 s per person (in the Worker isolate's memory), complete answers only. Ops status and the directory are
  cached 60 s, shared.
- **Other sources:** Yondr Ops `GET /api/status/public` (binding `OPS`) and the people directory, yondr-auth
  `GET /api/people` (binding `AUTH`). Both are called with the same forwarded session.

**The portal side of the contract** (each portal's README, "The Yondr home (hub API)"):

- `GET /api/hub/summary[?tz=]` → `{ portal, role, unread, counts: { needs_you, … }, needs_you: [item] (≤ 10) }`, plus
  `mine`, `recent`, `week`, `pulse` or `key_dates` where they apply. `role: null` = no role here.
- `GET /api/hub/search?q=` → `{ results: [{ type, id, title, subtitle, url }] (≤ 8) }`.
- Items: `{ id, kind, title, url, stage, label, at, due?, from?, action? }`. `stage` is one of `request`, `approval`,
  `tasks`, `review`, `library`, `off`.
- Both are read-only: nothing is written and nothing is marked read.
- Tests in each portal check:
  - the public 404;
  - the entrypoint's two paths only;
  - 401 without a session;
  - that the answer is filtered as the person.

**Adding a portal to the hub:**
1. In the portal: add a `Hub` entrypoint with the two paths and the tests, and deploy it.
2. In this repository: add a `HUB_*` binding in `wrangler.jsonc` and a line in `PORTALS` in `src/worker/hub.js`. Its
   icon name comes from `scripts/shared/yondr-icons.js`.
3. Deploy the portal first. The V1 binding names its entrypoint, so the portal must already export it.

V1 has no staging twin: these bindings point at the production Workers. Locally and in tests, fake bindings stand in
(`test/hub.test.mjs`; `scripts/hub-fixture.mjs` for the page checks).
