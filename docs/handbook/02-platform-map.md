# 02 · Platform map

![How overyondrdev.com fits together](images/diagram-architecture.png)

Everything runs on **Cloudflare** (one account, `3fac6c19097c5692e17198cffa818085`). Every site is a **Worker**
(a small program at Cloudflare's edge) on its own subdomain. Code is on **GitHub** (org `Overyondrdev`, all public).

## Sites, Workers and repositories

| Address | What it is | Worker | Repository | Deploys |
| --- | --- | --- | --- | --- |
| `overyondrdev.com`, `www.` | the Yondr home (`/`, live 13 Dec 2026) and its hub API (`/api/hub/*`); `/website` = Website Review; `/home-next` 301s to `/`; `/classic` = the previous home until 20 Dec | `overyondr-website-v1` | `overyondr-website-v1` | Workers Builds on merge |
| `v1.overyondrdev.com` | Website V1: overyondr.com rebuilt off Squarespace | `overyondr-website-v1` | `overyondr-website-v1` | Workers Builds on merge |
| `v2.overyondrdev.com` | Website V2: the redesign (future overyondr.com) | `overyondr-website-v2` | `overyondr-website-v2` | Workers Builds on merge |
| `v3.overyondrdev.com` | Website V3: a new design concept (the "Be Here Now" homepage, dynamic and animated; home page only; never public) | `overyondr-website-v3` | `overyondr-website-v3` | Workers Builds on merge |
| `auth.overyondrdev.com` | Yondr Google sign-in + people directory + picker | `yondr-auth` | `overyondr-website-v1` (`auth/`) | `npm run deploy` in `auth/` |
| `requests.overyondrdev.com` | Marketing Requests | `yondr-marketing-requests` | `marketing-request-portal` | `npm run deploy` (migrations first) |
| `staging-requests.overyondrdev.com` | Marketing Requests **staging twin**: fictional data, red STAGING ribbon, no email ([08](08-how-we-work.md#every-change-goes-to-staging-first)) | `yondr-marketing-requests-staging` | `marketing-request-portal` | `npm run deploy:staging` |
| `assets.overyondrdev.com` | Asset Library: approved logos, typography, photography; download in any size/format | `yondr-asset-library` | `asset-library` | `npm run deploy` |
| `tasks.overyondrdev.com` | **Yondr Tasks** (live since 11 Dec 2026): the marketing team's projects and day-to-day tasks as board, list, calendar and timeline; My Tasks; Inbox; installable desktop app | `yondr-tasks` | `tasks-portal` | `npm run deploy` |
| `builder.overyondrdev.com` | **Yondr Deck Builder** (live since 20 Dec 2026): branded pitch decks from templates; customise for an audience, present on any device, locked export, brand voice check, insights | `yondr-builder` | `builder` | `npm run deploy` |
| `schedule.overyondrdev.com` | **Brand Schedule** (live since 10 Dec 2026; private to four people, **not listed in the Dev Portal**): the brand-asset delivery schedule as a live Gantt timeline whose dates come from a scheduling engine; comments and questions on any item. Own sign-in page `/signin`: Yondr staff use Google, its one external guest types their email ([03](03-sign-in-and-access.md#the-one-exception-guests-on-the-brand-schedule)) | `yondr-schedule` | `schedule` | `npm run deploy` |
| `staging-schedule.overyondrdev.com` | Brand Schedule **staging twin**: fictional people and a fictional copy of the schedule, red STAGING ribbon | `yondr-schedule-staging` | `schedule` | `npm run deploy:staging` |
| `staging-tasks.overyondrdev.com` | Yondr Tasks **staging twin** (live since 10 Dec 2026): fictional people and a sample workspace, red STAGING ribbon, emails kept in an Outbox; connected to the Marketing Requests and Asset Library twins (service bindings) | `yondr-tasks-staging` | `tasks-portal` | `npm run deploy:staging` |
| `staging-assets.overyondrdev.com` | Asset Library **staging twin**: fictional people, sample library, red STAGING ribbon, emails kept in an Outbox, Images cap 100/month | `yondr-asset-library-staging` | `asset-library` | `npm run deploy:staging` |
| `ads.overyondrdev.com` | Ad Campaigns (display ad library) | `yondr-ad-portal` | `digital-ads-portal` | Workers Builds on merge |
| `staging-ads.overyondrdev.com` | Ad Campaigns **staging twin**: fictional people, sample campaigns, red STAGING ribbon, Slack kept in an Outbox | `yondr-ad-portal-staging` | `digital-ads-portal` | `npm run deploy:staging` |
| `cards.overyondrdev.com` | Christmas Card Request (seasonal) | `yondr-christmas-cards` | `christmass-cards` | Workers Builds on merge |
| `staging-cards.overyondrdev.com` | Christmas cards **staging twin**: fictional people and clients, red STAGING ribbon, open/closed/retired switch | `yondr-christmas-cards-staging` | `christmass-cards` | `npm run deploy:staging` |
| `feedback.overyondrdev.com` | Feedback tool: widget (on the website, Marketing Requests, Ad Campaigns, Asset Library and Christmas cards staff pages), API, admin dashboard | `yondr-feedback` | `yondr-feedback` | `npm run deploy` |
| `staging-feedback.overyondrdev.com` | Feedback tool **staging twin**: fictional people and feedback, test page with the widget, red STAGING ribbon, emails in an Outbox, nothing sent to Ops; answers only `staging-*` portals | `yondr-feedback-staging` | `yondr-feedback` | `npm run deploy:staging` |
| `ops.overyondrdev.com` | Yondr Ops: monitoring, alerts, backups, issues, auto-fix | `yondr-ops` | `yondr-ops` | `npm run deploy` |

**V1, V2 and V3 are completely separate** (owner decision): different designers, different repositories, different
Workers. Don't put one version's code in another's repository.

**Brand fonts on every tool** (owner's decision, 11 Dec 2026: *"these are free and this is an internal only
platform"*): every signed-in overyondrdev.com tool and preview is set in **Exposure and Milling from 205TF**. Each
Worker serves the fonts itself, same-origin and **only behind its own sign-in**, from the private R2 bucket
`yondr-v1-licensed-fonts`; the files never sit in a repository (all are public) and the Asset Library never offers them
for download. Public pages keep open-licence fonts: the Christmas card's `/holiday` (Fraunces, Inter Tight) and, out of
scope, the future public overyondr.com. How a tool adopts it: [13 → Brand type](13-design-system.md#brand-type-exposure-and-milling).

## Hub API: one home across the portals

The **Yondr home** (`overyondrdev.com`, live since 13 Dec 2026) shows each person what
needs them in every portal, one thing at a time. The Dev Portal Worker (`overyondr-website-v1`, `src/worker/hub.js`) is
the hub.

- **How it asks:** over a service binding to each portal's binding-only entrypoint `Hub`: Requests, Tasks, the Asset
  Library, the Ad Library, Feedback and the Brand Schedule. It forwards the person's own `yondr_session` and nothing
  else, so each portal answers only what that person may open.
- **Timing:** each portal gets 1.5 s; a slow one drops out quietly. Answers are cached 30 s per person.
- **Other sources:** Yondr Ops' staff status (binding `OPS`) and the people directory (binding `AUTH`).
- **Public hosts:** on every portal's public host, `/api/hub/*` answers 404.
- **Why the Dev Portal:** keep the sign-in Worker small, so a hub problem can never stop sign-in.

The full contract and how to add a portal: [PLATFORM.md §10](../PLATFORM.md#10-hub-api-one-home-across-the-portals).
The page itself: [04](04-portals-guide.md#the-yondr-home-overyondrdevcom) and
[13](13-design-system.md#the-yondr-home-one-thing-at-a-time).

| Binding (V1) | Worker | Entrypoint | Summary gives |
| --- | --- | --- | --- |
| `HUB_REQUESTS` | `yondr-marketing-requests` | `Hub` | approvals, final reviews, rounds ready for your review, questions, release checks (leads), your requests |
| `HUB_TASKS` | `yondr-tasks` | `Hub` | Inbox items that need you, tasks due today or overdue, your week, the portfolio pulse (owners/admins) |
| `HUB_ASSETS` | `yondr-asset-library` | `Hub` | assets waiting for approval and open requests (Brand admins), what's newly published for you |
| `HUB_ADS` | `yondr-ad-portal` | `Hub` | campaigns with ads to review (editors), unread notifications, recently approved campaigns |
| `HUB_FEEDBACK` | `yondr-feedback` | `Hub` | review rounds you're named on, items assigned to you, mentions, urgent owner decisions |
| `HUB_SCHEDULE` | `yondr-schedule` | `Hub` | key dates and your inbox, members only |
| `OPS` | `yondr-ops` | (default) | `GET /api/status/public` |
| `AUTH` | `yondr-auth` | (default) | `GET /api/people` (names, people in search) |

## Data: where it lives

| Store | Belongs to | Holds | Personal data? |
| --- | --- | --- | --- |
| D1 `yondr-feedback`, KV `yondr-feedback-screenshots` | Feedback | Feedback items, comments, admins list, screenshots | Staff names/emails |
| D1 `yondr-ops`, R2 `yondr-ops-backups` | Ops | Checks, incidents, alerts, issues, audit log, auto-fix log, keys calendar; nightly backups | Staff emails |
| R2 `yondr-backups-offsite` (**second** Cloudflare account `daaee4f6…348c`) | Ops | Weekly **encrypted** copies of the latest backups (8 weekly + 12 monthly), in case the main account is lost | Yes, encrypted (incl. card addresses) |
| D1 `yondr-ops-restore-drill` | Ops | Scratch copy for the monthly restore test, emptied afterwards | Briefly |
| D1 `yondr-home` | Website V1 (the Yondr home, binding `HOME_DB`) | Only `tour_progress`: which version of the home tour each person has seen (13 Dec 2026; handbook [13](13-design-system.md#tours)). Every portal keeps the same additive table for its own tour | Staff emails (the key only) |
| D1 `yondr-marketing-requests-db`, R2 `yondr-marketing-requests-files` | Marketing Requests | Requests, briefs, approvals, files | Staff |
| D1 `yondr-marketing-requests-staging`, R2 `yondr-marketing-requests-staging-files` | Marketing Requests staging | Fictional people and requests, the staging Outbox; emptied by every test run; not backed up | No (fictional only) |
| D1 `yondr-tasks`, R2 `yondr-tasks` (private) | Yondr Tasks (created 10 Dec 2026; in use since 11 Dec 2026) | Workspaces, projects, tasks, comments, Inbox, attachments, roles | Task content and comments by staff; no client data expected |
| D1 `yondr-schedule`, R2 `yondr-schedule` (private) | Brand Schedule (created 10 Dec 2026) | People and lanes, tasks, dependencies, actuals, files on rounds, comments, inbox, history, members, guest devices (hashed tokens) | Staff and one guest's names and emails; internal plans |
| D1 `yondr-schedule-staging`, R2 `yondr-schedule-staging` | Brand Schedule staging twin | Fictional sample only, reset by the end-to-end tests | None (fictional people) |
| D1 `yondr-tasks-staging`, R2 `yondr-tasks-staging` | Yondr Tasks staging twin | Fictional sample data only, reset by the end-to-end tests | None (fictional people) |
| D1 `yondr-asset-library`, R2 `yondr-asset-library` (private) | Asset Library | Assets, versions, cached renditions, collections, rights, downloads, requests, roles | Photos may show people (consent notes) |
| D1 `yondr-ad-portal-db`, R2 `yondr-ad-portal-assets` | Ad Campaigns | Ads, campaigns, roles, reviews, process settings; deleted items kept (`removed_at`) | Staff |
| D1 `yondr-ad-portal-db-staging`, R2 `yondr-ad-portal-assets-staging` | Ad Campaigns staging | Fictional people, sample campaigns and ads, the staging Outbox; emptied by every test run; not backed up | No (fictional only) |
| D1 `yondr-christmas-cards` | Christmas cards | **Client names and addresses** (kept; per-rep lists) | **Yes: client data** |
| D1 `yondr-christmas-cards-staging` | Christmas cards staging | Fictional people and clients; emptied by every test run; not backed up | No (fictional only) |
| KV `yondr-directory` | Sign-in (`yondr-auth`) | People directory: name, email, title only | Staff |
| R2 `yondr-brand-public` | Brand | Public brand files | No |
| R2 `yondr-v1-licensed-fonts` (private, no public access) | Website V1 and **every signed-in tool** (read only, binding `YONDR_FONTS`) | The 205TF brand webfonts, Exposure and Milling: the files the V1 Squarespace CSS loads from `/fonts/205tf-…woff2`, and since 11 Dec 2026 the brand type of every overyondrdev.com tool (Exposure [-20], [-30], [-50] with italics; Milling Triplex 1mm, 1mm italic, 1.5mm, 2.5mm; list in `scripts/shared/fonts.js`). Each tool's Worker serves them same-origin, **behind its sign-in**, never on a public page. **Never in a repository** (the repositories are public; the checks fail if one is committed). If lost, re-upload the supplied woff2 files from the Drive folder "03 Font Files - Do Not Share" under the names in `scripts/shared/fonts.js` (handbook [10](10-decisions-log.md), [13](13-design-system.md#brand-type-exposure-and-milling)) | No |

**Never delete live data** without the owner's say-so. Databases change only additively (new tables/columns).
Backups: [Operations → Backups](06-operations.md#backups-and-the-restore-drill).

## The DNS zone (overyondrdev.com)

Each site address is a Worker **custom domain** (Cloudflare manages it). The rest of the zone is **email**: Resend
(`resend._domainkey` DKIM, `send` and `rsend` CNAMEs), Cloudflare Email (`cf-bounce*`) and `_dmarc` (`p=reject`).
**DNS changes need the owner's approval.**

## overyondr.com (the public site)

Still on **Squarespace**. At the **cutover**, the signed-off website (V2 is on its way to being that) will serve
overyondr.com. Until the owner signs off, nothing adds overyondr.com routes. The V1 Worker already knows how to serve
any non-dev host, and analytics tags are re-added only at cutover.

## Scheduled jobs

| Job | Where | When |
| --- | --- | --- |
| Site checks (sign-in gate, health, Cloudflare usage) | Ops | every 5 minutes |
| Auto-fix watch (PRs, deploys, verification, automatic revert) | Ops | every 5 minutes |
| Backups, offsite copy (Sundays), restore drill (monthly), key reminders, access review, retention | Ops | 03:17 UTC daily |
| People directory sync from the Team Contact List | `yondr-auth` | 01:23, 07:23, 13:23, 19:23 UTC |
| End-to-end tests on staging (Marketing Requests) | GitHub Actions `e2e-staging.yml` | after each staging deploy, 06:17 UTC weekdays, on demand |
| End-to-end tests on staging (Christmas cards) | GitHub Actions `e2e-staging.yml` in `christmass-cards` | after each staging deploy, 06:43 UTC weekdays, on demand |
| End-to-end tests on staging (Ad Campaigns) | GitHub Actions `e2e-staging.yml` in `digital-ads-portal` | after each staging deploy, 06:37 UTC weekdays, on demand |
| Daily status report to the owner | Claude scheduled task | 07:47 New York, daily |
| Weekly hygiene report (branches, dependencies, docs drift) | Claude scheduled task | Mondays 10:23 New York |

Deeper detail: `docs/OPERATIONS.md` §1 (inventory) and `docs/PLATFORM.md` §1.
