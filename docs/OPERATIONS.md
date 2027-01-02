# overyondrdev.com operations hub

> Part of the [overyondrdev.com Handbook](handbook/README.md), the single source of truth. This page keeps the
> inventory, session rules and risk register.

The one place that says **what exists, who is working on what, what is at risk and how we work**. It sits on top of
the technical guide in `docs/PLATFORM.md` (sign-in, deploys, Cloudflare lessons), which you should also read.

Kept current by the hub Claude session. A scheduled daily check runs every morning and reports to the site owner. If you
change anything listed here (add a host, move code, change sign-in, add a database), update this file in the same PR.

_Last full audit: 27 Nov 2026._

## 1. Estate inventory

### Repositories (GitHub org `Overyondrdev`)
| Repo | What it is | Status |
| --- | --- | --- |
| `overyondr-website-v1` | Website Worker: portal, V1 (migrated Squarespace site) and `auth/` (the sign-in Worker) | Main repo. `main` protected; merges deploy via Workers Builds |
| `digital-ads-portal` | Ad library, `ads.overyondrdev.com` | Moved out of `ad-portal/` on 27 Nov ([v1 #30](https://github.com/Overyondrdev/overyondr-website-v1/pull/30), merged) |
| `christmass-cards` | Client Christmas-card address collection, `cards.overyondrdev.com` | Moved out of `apps/christmas-cards/` on 27 Nov ([v1 #20](https://github.com/Overyondrdev/overyondr-website-v1/pull/20) removes the old copy) |
| `marketing-request-portal` | Marketing request intake and approvals, `requests.overyondrdev.com` | Own repo from the start |
| `yondr-feedback` | Feedback tool: widget, API, admin, `feedback.overyondrdev.com` | Own repo since 27 Nov (6.1) |
| `yondr-ops` | Ops hub and **admin dashboard**: overview, issues (assign, track), people & permissions, status page for all staff, errors, deploys + rollback, backups + monthly restore drill, keys calendar, access review, alerts, auto-fix engine + revert, `ops.overyondrdev.com` | Own repo since 27 Nov (6.3) |
| `asset-library` | Asset Library (DAM): logos, typography, photography; resize/convert downloads; `assets.overyondrdev.com` | `main` protected; deploys with `npm run deploy` |
| `schedule` | Brand Schedule: the brand-asset delivery schedule, `schedule.overyondrdev.com` (private to four people) | Since 10 Dec 2026 ([schedule #1](https://github.com/Overyondrdev/schedule/pull/1)); deploys with `npm run deploy` |
| `tasks-portal` | Yondr Tasks: the marketing team's task manager, `tasks.overyondrdev.com` | Since 10 Dec 2026. Staging live; production live since 11 Dec 2026 ([tasks-portal #1](https://github.com/Overyondrdev/tasks-portal/pull/1)–#4); deploys with `npm run deploy` |
| `overyondr-website-v2` | V2, the redesign that becomes the public site: own Worker `overyondr-website-v2` with its own sign-in check (section 6.2) | `main` protected; merges deploy via Workers Builds |
| `overyondr-website-v3` | V3, a design concept ("Be Here Now" homepage; owner's request, 8 Dec 2026): own Worker `overyondr-website-v3` with its own sign-in check, the V2 pattern; never gets public hosts | Created 8 Dec 2026; merges deploy via Workers Builds |

All nine are **public** on GitHub, by decision (GitHub free plan). Treat every commit as published (R1).

### Cloudflare (account `3fac6c19097c5692e17198cffa818085`)
| Worker | Hosts | Data | Deploys from |
| --- | --- | --- | --- |
| `overyondr-website-v1` | `overyondrdev.com`, `www`, `v1` | static assets; D1 `yondr-home` (binding `HOME_DB`, since 13 Dec 2026: only `tour_progress`, which version of the home tour each person has seen, by login; handbook 13 "Tours"); private R2 `yondr-v1-licensed-fonts` (the 205TF brand webfonts Exposure and Milling, served at their old `/fonts/205tf-…woff2` URLs behind the sign-in; never in the public repo; since 11 Dec 2026 also bound read only as `YONDR_FONTS` by every signed-in tool that uses the brand type, handbook 13) | Workers Builds on merge to `main` |
| `overyondr-website-v2` | `v2` | none (static assets) | Workers Builds on merge to `main` (repo `overyondr-website-v2`) |
| `overyondr-website-v3` | `v3` | none (static assets) | Workers Builds on merge to `main` (repo `overyondr-website-v3`) |
| `yondr-feedback` | `feedback` | D1 `yondr-feedback`, KV `yondr-feedback-screenshots`, Workers AI | `npm run deploy` in `yondr-feedback` |
| `yondr-ops` | `ops` (+ crons: every 5 min monitoring, every 5 min auto-fix, 03:17 UTC backups) | D1 `yondr-ops`, D1 `yondr-ops-restore-drill` (scratch for the monthly restore test; emptied after), R2 `yondr-ops-backups`, offsite R2 `yondr-backups-offsite` in the **second** Cloudflare account `daaee4f62a02d2fa043f8e3c9eb4348c` (weekly encrypted backup copies over the S3 API, bucket-scoped token; Sundays on the backup cron), Workers AI, deep-check token secrets `ASSETS_OPS_READ_TOKEN`, `ADS_/REQUESTS_/CARDS_OPS_HEALTH_TOKEN` (pairs with the portals' `OPS_READ_TOKEN`/`OPS_HEALTH_TOKEN`; handbook 09 "Rotate a key"), service binding to `yondr-feedback` (role changes as the signed-in admin; the auto-fix ↔ feedback loop with the ingest token); reads the other four D1 databases (read-only) | `npm run deploy` in `yondr-ops` |
| `yondr-auth` | `auth` (+ cron 4×/day: people directory sync from the sheet with the service account once `DIRECTORY_SA_KEY` is set; until then the owner-connector import) | KV `yondr-directory` (names, emails, titles from the Yondr Team Contact List; no phones or locations) | `wrangler deploy` in `auth/` |
| `yondr-asset-library` | `assets` | D1 `yondr-asset-library`, private R2 `yondr-asset-library`, Cloudflare Images binding (monthly cap on new transformations), Resend email (off until its `RESEND_API_KEY` secret is set); secret `OPS_READ_TOKEN` (Ops deep check) | `npm run deploy` in `asset-library` |
| `yondr-tasks` | `tasks` (live since 11 Dec 2026; listed in the Access Bypass app) | D1 `yondr-tasks`, private R2 `yondr-tasks`, read-only R2 `yondr-v1-licensed-fonts`, service bindings `ASSETS`, `REQUESTS`, Workers AI, cron every 15 min, Resend email (off until `RESEND_API_KEY`); secrets `OWNER_EMAILS`, `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` (production pair), `OPS_HEALTH_TOKEN` (Ops deep check, paired with `TASKS_OPS_HEALTH_TOKEN`) | `npm run deploy` in `tasks-portal` |
| `yondr-schedule` | `schedule` | D1 `yondr-schedule`, private R2 `yondr-schedule` (files on rounds); its own guest sign-in (handbook 03); secrets `OWNER_EMAILS`, `ACCESS_EMAILS`, `OPS_HEALTH_TOKEN` (Ops deep check, paired with `SCHEDULE_OPS_HEALTH_TOKEN`) | `npm run deploy` in `schedule` |
| `yondr-schedule-staging` | `staging-schedule` (**staging twin**, `PLATFORM.md` §9) | D1 `yondr-schedule-staging`, R2 `yondr-schedule-staging`: **fictional data only**, reset by the end-to-end tests; no email; secrets `STAGING_TEST_PRIVATE_JWK`, `OWNER_EMAILS` | `npm run deploy:staging` in `schedule` |
| `yondr-builder` | `builder` (Deck Builder, live since 20 Dec 2026) | D1 `yondr-builder`, private R2 `yondr-builder` | repository `Overyondrdev/builder` (its README "Deploy") |
| `yondr-builder-staging` | `staging-builder` (**staging twin**, `PLATFORM.md` §9) | D1 `yondr-builder-staging`, R2 `yondr-builder-staging`: **fictional data only** | repository `Overyondrdev/builder` |
| `yondr-tasks-staging` | `staging-tasks` (**staging twin**, `PLATFORM.md` §9) | D1 `yondr-tasks-staging` (+ D1 `yondr-tasks-staging-e2e`, binding `DB_E2E`: the end-to-end tests' scratch database), R2 `yondr-tasks-staging`: **fictional data only**, reset by the end-to-end tests; no email (Outbox), no crons; secrets `STAGING_TEST_PRIVATE_JWK`, `OWNER_EMAILS` | `npm run deploy:staging` in `tasks-portal` |
| `yondr-asset-library-staging` | `staging-assets` (**staging twin**, `PLATFORM.md` §9) | D1 `yondr-asset-library-staging`, R2 `yondr-asset-library-staging`: **fictional data only**, reset by the end-to-end tests; no email (Outbox), no crons; the same Images binding with a cap of 100 new sizes a month; secrets `STAGING_TEST_PRIVATE_JWK`, `OWNER_EMAILS` | `npm run deploy:staging` in `asset-library` |
| `yondr-ad-portal` | `ads` | D1 `yondr-ad-portal-db`, R2 `yondr-ad-portal-assets`; secret `OPS_HEALTH_TOKEN` (Ops deep check) | Workers Builds from `digital-ads-portal` |
| `yondr-christmas-cards` | `cards` | D1 `yondr-christmas-cards` (client addresses: **personal data**), email binding; secret `OPS_HEALTH_TOKEN` (Ops deep check) | Workers Builds from `christmass-cards` |
| `yondr-marketing-requests` | `requests` | D1 `yondr-marketing-requests-db`, R2 `yondr-marketing-requests-files`, Resend email; secret `OPS_HEALTH_TOKEN` (Ops deep check) | `wrangler deploy` |
| `yondr-marketing-requests-staging` | `staging-requests` (**staging twin**, `PLATFORM.md` §9) | D1 `yondr-marketing-requests-staging`, R2 `yondr-marketing-requests-staging-files`: **fictional data only**, reset by the end-to-end tests; no email (Outbox), no crons; secrets `STAGING_TEST_PRIVATE_JWK`, `OWNER_EMAILS` | `npm run deploy:staging` in `marketing-request-portal` |
| `yondr-ad-portal-staging` | `staging-ads` (**staging twin**, `PLATFORM.md` §9) | D1 `yondr-ad-portal-db-staging`, R2 `yondr-ad-portal-assets-staging`: **fictional data only**, reset by the end-to-end tests; no Slack (Outbox), no crons; secrets `STAGING_TEST_PRIVATE_JWK`, `OWNER_EMAILS` | `npm run deploy:staging` in `digital-ads-portal` |
| `yondr-feedback-staging` | `staging-feedback` (**staging twin**, `PLATFORM.md` §9) | D1 `yondr-feedback-staging`, KV `yondr-feedback-screenshots-staging`: **fictional data only**, reset by the end-to-end tests; emails in an Outbox, nothing sent to Ops, CORS only for `staging-*` hosts; secrets `STAGING_TEST_PRIVATE_JWK`, `STAGING_OWNER_EMAILS` | `npm run deploy:staging` in `yondr-feedback` |
| `yondr-christmas-cards-staging` | `staging-cards` (**staging twin**, `PLATFORM.md` §9) | D1 `yondr-christmas-cards-staging`: **fictional data only**, reset by the end-to-end tests; the app sends no email; secrets `STAGING_TEST_PRIVATE_JWK`, `STAGING_OWNER_EMAILS` | `npm run deploy:staging` in `christmass-cards` |

Also: R2 bucket `yondr-brand-public` (brand files). `overyondr.com` itself is still on Squarespace.

### Live checks that must always hold
- Every `*.overyondrdev.com` host answers a signed-out visit with a redirect to `auth.overyondrdev.com/login`
  (`cards` uses its own `/auth` step, which starts the same Google sign-in).
- `workers_dev: false` and `preview_urls: false` in every Wrangler config (staging environments included).
- No production Wrangler config sets `STAGING` or `STAGING_TEST_JWK` (each repo's `check` enforces it).
- No Worker serves an `overyondr.com` route before cutover sign-off.
- Zero Trust → Overview shows **0 of 1** Access seats used.

## 2. How Claude sessions work here

Several Claude sessions work on this estate at once. To keep it calm:

1. **One session per area.** Website/V1/V2/feedback/auth; ad library; marketing requests; Christmas cards; hub (this
   doc, cross-cutting checks). A session working outside its area says so in its PR.
2. **Always branch, always PR, never push or force-push `main`.** Wait for the required checks.
   **When a PR is ready, merge it yourself (squash) and push — don't wait for the owner** (owner's standing instruction,
   27 Nov 2026), unless the owner said otherwise for that piece of work. "Ready" means: required checks green, branch
   up to date with `main`, docs updated, no open review questions. After merging, check the change live and say what you
   checked. Still ask first for: `overyondr.com` cutover, deleting data or databases, DNS changes, and anything the owner
   asked to approve.
3. **Cross-cutting changes** (sign-in, `session.js`, DNS, Access, shared docs such as `CLAUDE.md`/`PLATFORM.md`) are
   announced in the PR description with "Affects: <other repos>". Before opening one, check for open PRs touching the
   same files and rebase after they merge, rather than racing.
4. **Docs move with code.** A PR that changes behaviour updates the README/CLAUDE.md/help article that describes it,
   and the [Handbook](handbook/README.md) when what it says changes (then republish it to Drive).
5. **No new Worker, host, database or bucket** without adding it to section 1 and following the new-site checklist in
   `PLATFORM.md`.
6. **`session.js` copies stay identical** in every repo (CI checks in each). A change to `auth/src/session.js` means a
   PR in every repo listed in `PLATFORM.md` §2.
7. **Never commit secrets or personal email addresses.** Owner lists are secrets (`OWNER_EMAILS`).
8. **Finish cleanly.** Delete merged branches; don't leave work only on a branch.

## 3. Risk register

Severity: **High** = could expose data or break sign-in; **Medium** = real defect or drift that will bite; **Low** = tidy-up.

| # | Sev | Risk | Action | Where |
| --- | --- | --- | --- | --- |
| R1 | Accepted | All repos are public (owner decision: GitHub free plan). Code, config IDs and docs are readable by anyone | Keep public. Never commit secrets, personal emails, client data or internal-only notes; review diffs with that in mind | all |
| R2 | Medium | Feedback admin: a non-owner admin could demote an owner by re-adding them as admin, then remove them | **Fixed** (v1 #31; carried into `yondr-feedback`) | feedback |
| R3 | Medium | Orphaned `overyondr-website-v2` repo still claims `v2.overyondrdev.com` in its `wrangler.jsonc`, with no sign-in check. A deploy from it would take the v2 host away from the website Worker and could make V2 public. No such Worker exists today | **Closed** (November 2026): V2 now runs as its own Worker with the sign-in check (section 6.2) | v2 repo |
| R4 | Resolved | Ad library accepts any Cloudflare Access token from the team (no audience or email-domain check) as a fallback | **Fixed** 27 Nov ([digital-ads-portal#3](https://github.com/Overyondrdev/digital-ads-portal/pull/3)): Google session only; checked live (fake Access token → 401) | `digital-ads-portal` |
| R5 | Resolved | Ad library help article "Signing in" still describes one-time email codes and week-long sessions; the real sign-in is Google with 12-hour sessions | **Fixed** 27 Nov (digital-ads-portal#3) | `digital-ads-portal` |
| R6 | Low | Open v1 PRs #20 (remove cards copy) and #29 (`PLATFORM.md`) touch nearby files; #30 merged 27 Nov. #29 is updated for the new repo layout and no longer overlaps #20 | Merge #20 and #29 in either order; then #29's author changes cards from "moving to" to "in" | v1 |
| R7 | Low | V2 lead forms show "sent" but only log the data when `PUBLIC_FORM_ENDPOINT` is unset | HubSpot is no longer used (owner, 2 Dec 2026): choose where V2 forms send their data before the cutover, which is on hold | v2 repo |
| R8 | Resolved | Access-token fallbacks remain in the website, ad library and cards; Christmas cards still routes the old email-code sign-in API | **Closed** 30 Nov 2026: website and ad library had none left; Christmas cards' email-code sign-in, own session cookie and Access fallback removed ([christmass-cards#6](https://github.com/Overyondrdev/christmass-cards/pull/6)); checked live (signed out → Yondr login, API 401) | all |
| R9 | Low | Test plus-addresses (`name+test@`) can't sign in with Google, so role testing on live sites has no test accounts | Decide: dedicated Workspace test users, or test with colleagues | owner |
| R10 | Low | `v1.overyondrdev.com` was missing from the `noindex` rules in `public/_headers` | **Fixed** in this PR | v1 |
| R11 | Resolved | CI actions were pinned to tags, not SHAs; Dependabot didn't watch `v2/` or `auth/` | **Closed** 2 Dec 2026: every workflow in all 8 repositories uses actions pinned to full commit SHAs with a `# vX.Y.Z` comment (each pin checked against its tag), and every repository has weekly Dependabot `npm` + `github-actions` entries (v1 includes `auth/`; V2 is its own repository) | all |
| R12 | Low | Copyright reads "© Yondr, Inc. 2027" while it is 2026 (deliberate, #25) and is hard-coded in ~200 files | Confirm intended; generate the year at build time later | v1 |
| R13 | Resolved | Stale "Cloudflare Access" wording in code comments and docs (`README.md`, `wrangler.jsonc`, `v2/CLAUDE.md`, `v2/README.md`, `src/worker/index.js`) | **Closed** 30 Nov 2026: swept; remaining mentions describe the Bypass setup correctly | v1 |
| R14 | Resolved | Root `check:links` reported ~294 broken links, nearly all false positives (redirects, query-string pages, `/blog` next to `dist/blog/`, trailing slashes, og:image URLs on the production host, blocked external hosts); the step was non-blocking | **Closed** 2 Dec 2026: `scripts/check-links.mjs` crawls every built page and query-string route through the real Worker (`wrangler dev`), checks production-host URLs against it and skips other sites; 1,553 links, 0 broken; the CI step is blocking. One link broken on Squarespace too is allow-listed there (`/arkansas` "Read the Article" button whose URL is the headline text; the owner should fix it on Squarespace or give the article URL). V2's link check was already clean and blocking | v1 |
| R15 | Resolved | npm advisories in build tooling: moderate minimatch/glob via `linkinator` (v1, V2) and high `ws` via `wrangler` → `miniflare`, which pins `ws@8.21.0` (every Worker repository). Not shipped to visitors | **Closed** 2 Dec 2026: `overrides` (no new dependencies): `linkinator` → `glob ^14.0.6` (linkinator 8.1.0, the latest, still asks for glob 13; it only calls `glob(path)`) and `ws 8.23.1` (as marketing-request-portal already did). `npm audit` reports 0 in all 8 repositories. Remove the overrides once linkinator and wrangler ship fixed ranges | all |
| R16 | Medium | Workers Builds for `yondr-ad-portal` gets no push events from `digital-ads-portal` (Cloudflare's GitHub app likely lacks access to the new repo), so merges there don't deploy until someone builds by hand | Owner: GitHub → Settings → Applications → Cloudflare Workers and Pages → Configure → add `digital-ads-portal` (and `christmass-cards` if missing) | GitHub (owner only) |
| R17 | Resolved | Ad library's `OWNER_EMAILS` is a committed plain variable, not a secret | **Fixed** 27 Nov ([digital-ads-portal#4](https://github.com/Overyondrdev/digital-ads-portal/pull/4)): now a secret | `digital-ads-portal` |
| R18 | Low | V1 (and the Dev Portal pages from the same Worker) sends `Content-Security-Policy-Report-Only`, not an enforced CSP: V1 is Squarespace's page HTML (inline scripts and styles) plus HubSpot, Vimeo, Elfsight and Shopify embeds, and an enforced policy could silently break one. The other security headers (HSTS without `includeSubDomains`, nosniff, Referrer-Policy, `X-Frame-Options: SAMEORIGIN`, Permissions-Policy without `display-capture` so the feedback widget can take screenshots) are enforced on every Worker response | **Reviewed** 2 Dec 2026: Playwright crawl through `wrangler dev` of every page type (home, blog index, posts, author/tag/category/offset pages, HubSpot form pages, Vimeo pages, Elfsight pages, Shopify links, 404, Dev Portal `/`, `/website`, `/autofix-test`) with the feedback widget opened: **0 violations**. Tightened: YouTube and Vimeo removed from `script-src` (iframes and links only). **Still report-only**: the review sandbox could not reach HubSpot, Vimeo or Elfsight, so their follow-up loads (HubSpot form code and its iframe, Elfsight apps, fonts) were never exercised; `'unsafe-inline'` stays for the 9 inline `hbspt.forms.create()` calls and the portal's inline scripts. Next: open a HubSpot form page and the events gallery on v1.overyondrdev.com with the browser console open (or have the feedback widget report `securitypolicyviolation` events to Ops), add what they need, then switch to `Content-Security-Policy`. Consider HSTS `includeSubDomains` once every overyondr.com subdomain is HTTPS | v1 `src/worker/index.js` (`SECURITY_HEADERS`, `CSP_REPORT_ONLY`) |
| R19 | Mitigated | Auto-fix spend: the Claude API key is paid per use; a bug storm or a prompt injection could run up cost | **Mitigated** (owner rules, §6.3): $50/month budget in Ops, owners alerted at 50 %/70 % and when the forecast is over budget, auto-fix pauses at 90 % ($45) until an owner approves more; Claude Console spend limit $60 as a hard backstop; kill switch `autofix_enabled` | `yondr-ops`, website workflows, Claude Console |

## 4. Daily check (what the morning report covers)
1. Every host above redirects signed-out visitors to sign-in; `auth` answers; `overyondr.com` still Squarespace.
2. TLS certificates have more than 14 days left.
3. Cloudflare: list of Workers, D1, KV, R2 matches section 1 (new or missing items flagged).
4. Repos: commits to `main` in the last 24 h, open PRs and their age, stale branches, failing CI.
5. Claude sessions: which are working, blocked on the owner, or finished with something to merge.
6. Risk register: anything new; anything closed.

## 5. Cutover readiness (overyondr.com → this Worker)
Not started. Needs owner sign-off. Before it: V1 parity sign-off (`scripts/migrate/compare.mjs`), analytics tags
re-added, `overyondr.com` routes in `wrangler.jsonc`, root link check blocking (done Dec 2026), actions SHA-pinned (done Dec 2026), R1/R3/R7 closed,
redirects verified against the live site, and a rollback plan (point DNS back to Squarespace).

## 6. Planned restructuring (owner decisions, 27 Nov 2026)

### 6.1 Feedback tool becomes its own product (first)
Status: **done 27 Nov.** Live on `feedback.overyondrdev.com` (in the Access Bypass app); the website embeds it (#32);
data upgraded in place (`project`, `asset`, `asset_label`). **Scope (owner, 27 Nov): the widget is on the website only**
(portal, V1, V2). Other tools add it only when the owner decides to.
The feedback widget, API, admin dashboard and data move out of the website into a **universal, pluggable tool** that
any site or internal tool can add with one script tag, to collect documented, individual feedback on pages and on
specific assets (an ad, a request, a card design).
- New repo **`Overyondrdev/yondr-feedback`**, own Worker **`yondr-feedback`** on **`feedback.overyondrdev.com`**.
- Keeps the existing data: D1 `yondr-feedback`, KV `yondr-feedback-screenshots` and Workers AI move to the new Worker's
  bindings (no copy, no migration). Admin moves to `feedback.overyondrdev.com/admin`; `overyondrdev.com/admin`
  redirects there.
- Embed: `<script src="https://feedback.overyondrdev.com/widget.js" data-project="v1" defer>`; optional
  `data-asset="<id>"` or `YondrFeedback.open({ asset })` to attach feedback to one item. The API allows credentialed
  requests from `https://*.overyondrdev.com` only and checks the Yondr sign-in like every site.
- The website preview toolbar and tour become an optional module of the same script (`data-toolbar="website"`).
- Website, V2 and the portals then only carry the script tag.

### 6.2 V2 becomes its own site (second)
V1 and V2 must not be confused: V2 is on its way to becoming the public main website.
- V2 code moves from `overyondr-website-v1/v2/` to **`Overyondrdev/overyondr-website-v2`** (its `main` is empty
  today; the orphaned early copy there is replaced). Own Worker **`overyondr-website-v2`** serving
  `v2.overyondrdev.com`, with its own copy of `session.js`, Workers Builds deploys, and the feedback script tag.
- **Done (November 2026):** the V1 Worker no longer serves `v2.` or `dist/__v2`; `v2/` and its CI steps are removed from the V1 repo.
- Switch-over: the new Worker is verified first, then the `v2.overyondrdev.com` domain is moved to it in one step, then
  the V1 cleanup PR merges. Signed-out visitors must still land on the sign-in page throughout.
- Later, the `overyondr.com` cutover will point at whichever site is signed off as the public site.

### 6.3 Operations: alerts, backups, auto-fix (owner decisions, 27 Nov 2026)
- **Email: Resend for all overyondrdev.com email** (PLATFORM.md §6), one API key per sending Worker.
- **More owner decisions (27 Nov):** no Google Workspace test user (signed-in checks stay manual); HubSpot wiring
  for V2's forms is parked (R7 stays open, not urgent); the feedback widget stays on **V1 and V2** (and the portal), with
  the preview toolbar, including after V2 moves to its own Worker.
- **Yondr Ops** (`ops.overyondrdev.com`, repo `yondr-ops`, live 27 Nov): checks every site every 5 minutes; alerts on
  change (and "resolved"), critical re-alerts hourly; admins (the feedback admin list) add people on **Alerts** and pick
  per person: alert types, email/Slack, severity, quiet hours. Owners always get `site_down`/`site_exposed`. Every alert
  is logged. Nightly backups of all D1 databases to R2: 30 daily + 12 monthly, the same for personal data (the
  Christmas-card addresses are **kept**, by owner decision; owner-only downloads).
- **Until email/Slack are connected**: an hourly Claude scheduled task checks every host and pushes to the owner's phone
  only when something fails. Retire it once Ops alerts are delivering.
- **Owner decisions on feedback (4 Dec 2026):** owners **Implement**, **Deny**, **Later** (reminder date) or **Reject**
  (duplicate, spam, not an issue, can't reproduce) each item. Implement widens the rule below for that one item: an
  owner's explicit Implement may send **any** type of feedback to the builder (after a "Still valid?" check and the
  ambiguity questions), with the same forbidden areas, limits, budget and **owner approval in Ops**; automatic triage
  still only takes objective bugs. A **"Still valid?"** check closes clearly fixed items as Already fixed (never
  deleted). Handbook [07](handbook/07-auto-fix.md).
- **Auto-fix rules (owner):** only feedback of type **bug** can be auto-fixed, and only when it is **objective**
  (verifiable: errors, broken links, a form that fails, broken layout at 375 px, text differing from its source,
  sign-in failures). **Subjective** issues (look, wording, tone, preference), even if marked critical, never auto-fix:
  they go to a person. Objective critical bugs are fixed immediately; other objective bugs are queued. Fixes go
  through a PR with all checks, can't touch sign-in, deploy config, CI or migrations, have a size limit, are verified
  after deploy and reverted automatically if anything breaks. Every step is logged in Ops (**Auto-fixes**), each with
  a **Revert** button; updates go out as `autofix_*` alerts. Master switch `autofix_enabled` is off until the owner turns
  it on. Engine: Claude Code GitHub Action with a Claude API key from Claude Console (`ANTHROPIC_API_KEY` org secret, monthly spend limit set in Console; owner decision 27 Nov: no Terminal step).
- **Auto-fix spending rules (owner, 27 Nov):** the Claude API key is paid per use. Budget **$50 a month** (calendar
  month, UTC). Every workflow run reports what it cost to Ops (a run whose cost can't be read counts as $2). Owners are
  alerted **before** reaching the budget: at **50 %** and **70 %** (once each a month), and **ahead of time** when the
  forecast (spend so far ÷ days elapsed, at least 3, × days in the month, plus $2 per fix waiting or in progress) is over
  budget (at most once a day). At **90 % ($45)** auto-fix **pauses**: bugs are still triaged and queued, nothing starts,
  and the workflows' gate answers "paused: budget". It carries on this month only when an owner **approves** more in Ops
  (Auto-fixes → Spend; up to $100 at a time, audited, alert to owners), and from the 1st of the next month. These alerts
  always reach owners and ignore quiet hours. **Backstop:** the Claude Console workspace's monthly spend limit is
  **$60**; if owners approve more than $10 extra in a month, they raise the Console limit too. Details: `yondr-ops`
  README "Auto-fix → Spending".
- **Public issues, private people (owner, 27 Nov):** the owner accepted that auto-fix issues and PRs are public (free
  GitHub plan, R1) **on the condition that personal details stay private**. What is sent: the bug's text, title, page
  URL/path, page title and asset name, its type, priority and project, and how many screenshots there are. What is
  removed from that text (in the feedback tool, and again in Ops, before anything reaches GitHub): e-mail addresses;
  phone numbers (international and local formats); street addresses with the town and postcode/ZIP after them; UK
  postcodes; secrets in URLs (parameters named like key/token/secret/password/auth/session/signature/code), Bearer/Basic
  credentials and known token formats. What is never sent: the author, assignee, voters and commenters, any name, and the
  screenshots themselves (they stay behind the Yondr sign-in). The issue says "an admin" classified it, not who. The
  feedback widget warns people reporting a bug that it may be shared publicly and not to include personal or
  confidential details.
- **How it is built** (27 Nov 2026; full flow, setup and security model: `yondr-ops` README "Auto-fix"):
  the feedback tool reports every item to Ops; Ops triages (type, project → repo, objective/subjective by Workers AI,
  where *unsure = subjective*; admins can override with **Mark objective / Mark subjective**) and, for an objective bug,
  opens a GitHub issue labelled `autofix` in the target repo (critical: at once; others: at most 3 an hour, setting).
  `.github/workflows/autofix.yml` (in this repo and `overyondr-website-v2`; the portals ads, assets, cards, requests and
  feedback get it once the owner merges their workflow PRs, 4 Dec 2026; Ops never; until then their bugs go to a person;
  handbook 07 "Which repositories have the builder") lets Claude edit files and run the build only; a separate step checks the change
  mechanically (no sign-in/`auth/`/`src/worker/`, Wrangler, CI, migrations, dependencies, `_headers`/`_redirects`;
  ≤ 10 files, ≤ 200 lines) and opens the PR; `autofix-guard.yml` checks again and reports the fix to Ops as **waiting
  for approval** (it never turns on auto-merge). After the owner's **Approve and publish** in Ops, Ops turns on
  auto-merge, which waits for the required checks. After the merge Ops watches the Workers Builds deploy and the site checks for 15 minutes:
  failure → automatic revert PR; otherwise "verified". Only the ops account (variable `AUTOFIX_ACTORS`) can start a fix;
  issues and PRs are public, so personal details are removed first (see "Public issues, private people" above) and
  staff should keep bug reports free of confidential details. Required before switching on: the owner setup list in that README (tokens, org secrets and
  variable, labels, *Allow auto-merge*, `build` as a required check on `main`, **0 required approvals**).
- **Owner approves each fix (owner, 2 Dec 2026):** no automatic fix goes live without the owner's approval, and the
  owner approves it **in Yondr Ops**, not in GitHub. Ordinary pull requests (sessions' docs, content and code) need **no
  approval**: the `main` rulesets require **0 approvals** (checks still required). When a fix passes its guard, Ops
  sends `autofix_awaiting_approval` to the owners (owners always; quiet hours apply unless the bug is critical; a
  reminder every 24 hours while it waits; listed on the Overview, the Auto-fixes tab and the daily digest). Ops →
  Auto-fixes → the fix shows the bug as reported (text, page, screenshot links, feedback item), the change (files,
  +/- lines, link to the PR's Files tab), the checks and the page. **Approve and publish** (owners only, confirmed,
  audited) turns on auto-merge with the ops account's token, pinned to the commit shown; the fix then continues as
  before (merge → deploy → verification → automatic revert if needed). **Reject** (owners only, confirmed, audited)
  closes the PR with a short note and hands the bug to a person (an Ops issue). A waiting fix is never timed out or
  reverted, and a new push to it needs a new approval. Nothing else in the rules above changes.
- **Christmas cards:** addresses are associated with each rep and curated into per-rep lists for ongoing
  communications (work in the cards repo).
