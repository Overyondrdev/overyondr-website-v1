# 06 · Operations: monitoring, alerts, backups, email

**Yondr Ops** (`ops.overyondrdev.com`) is the control room. Admins see everything; other staff see the read-only
**Status** page. Full technical reference: the `yondr-ops` repository README.

![Yondr Ops overview (example data)](images/ops-overview.png)

## What is watched

| Check | How often | Alert |
| --- | --- | --- |
| Every site answers a signed-out visit with the sign-in page (never content) | 5 min | `site_exposed` (critical) / `site_down` |
| `auth` sign-in page, feedback widget, APIs answer as expected; the people directory API (`auth./api/people`) and the Ops dashboard itself refuse signed-out visitors | 5 min | `site_down` / `site_exposed` |
| overyondr.com still Squarespace (until cutover) | 5 min | `config_drift` |
| Server errors per Worker: real 5xx answers (handled 500s too, from Workers Observability) plus crashes. Alerts on **2 or more in 15 minutes whatever the traffic**, a new one in two runs in a row, or > 2 % of ≥ 20 requests (high above 10 %); staging Workers show but never page. Browser error spikes; a deploy that makes things worse | 5 min | `error_rate`, `client_errors_spike`, `deploy_regression` |
| **Deep checks**: each portal's database answers within 5 s, both directly (read-only `SELECT 1` for every portal database, `db:*`) and **through the portal's own Worker** (`deep:*`): `deep:ads`, `deep:requests`, `deep:cards` (token-only `GET /api/ops/health`, `{ ok, db_ms }` only), `deep:assets` (token-only usage endpoint), `deep:feedback` (the feedback tool's token-only `GET /api/ops/health` with `OPS_INGEST_TOKEN`, `{ ok, db_ms }` only, since 9 Dec 2026). A deep check alerts only after two slow or failed answers in a row (it retries once after 1.5 s). Each token is a pair of Worker secrets with one random value (names in [Rotate a key](09-runbooks.md#rotate-a-key)) | 5 min | `site_down` (high) |
| Latest deploy of `main` per Worker succeeded | 5 min | `deploy_failed` |
| Cloudflare Access: every site in a Bypass rule; **no seat-costing Access rule anywhere**; seats in use | hourly / daily | `config_drift` (seat rule = high), `access_seats_used` |
| Inventory: Workers, D1, KV, R2 match the expected list (`EXPECTED_INVENTORY` in yondr-ops `src/checks.js`; R2 includes V1's private font bucket `yondr-v1-licensed-fonts`) | hourly | config drift |
| Cloudflare usage (requests, D1 rows, Workers AI) vs plan | hourly | `usage_limit` |
| People directory synced in the last 13 hours (and by which source: service account or the owner's connection) | hourly | `config_drift` |
| Backups ran; monthly restore drill passed | daily | `backup_failed`, `restore_drill_failed` |
| Keys expiring in 30 / 14 / 0 days | daily | `key_expiring` |

Ops alerts **on change** (and again when resolved). Critical problems re-alert hourly until fixed.

### Found before it matters (25 Dec 2026)

- **Security and speed posture** (Ops, hourly): the Cloudflare security settings (Always Use HTTPS, TLS 1.2+, HSTS),
  every site's security headers and HTTPS redirect, every site's response time (≤ 1.5 s) and the feedback widget's
  weight (≤ 250 KB). A weakening raises `config_drift`. Details: PLATFORM.md §5 "Cloudflare security settings".
- **One name, one meaning** (every repository's `npm run check`): a CSS class may not get two different layouts in one
  stylesheet, and a browser script may not declare the same top-level function twice. Both caused real bugs on
  25 Dec 2026 (the Asset Library's comments laid out side by side; Ops' *Approve more spend* opening the wrong dialog).
  `scripts/css-conflicts.mjs` is identical in every portal.

## Alerts: who gets what

- Admins add people on **Alerts** and choose per person: alert types, **email** (Resend) and/or **Slack**, minimum
  severity and quiet hours.
- **Owners always get** `site_down`, `site_exposed`, server errors (`error_rate`; their quiet hours apply; never for staging), rollback, restore-drill failures, expiring keys, critical issues
  and auto-fix budget alerts, and the Monday **weekly digest** (backups and ideas; their quiet hours apply). Critical
  alerts ignore quiet hours.
- Owners may add an **outside address** (e.g. a personal Gmail for testing, while work mail filters are sorted out).
- Every alert is logged (**Alerts → log**). **Send test alert** checks delivery.

## Issues, incidents, deploys

- **Issues**: things to fix, created automatically (from failing checks and from feedback) or by hand. Assign them
  with the directory picker (assignees are emailed), set priority, and track them to closed.
- **Incidents** open when a site check fails and close when it recovers.
- **Deploys**: every Worker's recent deployments. A deploy that makes a site check fail is flagged. Owners can **roll
  back** to the previous version (confirmed, audited; uses a separate deploy token).
- **Errors**: server errors per Worker and browser errors reported by the pages.
- **Feedback and auto-fix stay in step** (Dec 2026): closing or deleting a feedback item cancels a queued fix (or tells
  the owners about one under way); a verified, reverted or rejected fix updates the feedback item, and Ops' 5-minute
  run also sends the feedback tool's waiting author emails ([Auto-fix](07-auto-fix.md)).

## Backups and the restore drill

- **Nightly (03:17 UTC)**: every D1 database (feedback, ops, ad library, marketing requests, Christmas cards) is
  backed up to the private R2 bucket `yondr-ops-backups`. Kept: **30 daily + 12 monthly** (the Christmas card addresses, which are personal data, have a shorter retention setting). A weekly digest confirms backups are running.
- **Monthly restore drill**: the latest backup is restored into the scratch database `yondr-ops-restore-drill` and
  checked (tables and row counts). Personal data is wiped from the scratch copy straight after. A failure alerts owners.
- **Offsite copy** (owner approved 2 Dec 2026): every **Sunday** the latest good backup of each database is
  **encrypted** (AES-256-GCM) and copied to R2 bucket `yondr-backups-offsite` in the owner's **second Cloudflare
  account**, so losing the main account doesn't lose the backups too. Kept: **8 weekly + 12 monthly**. Ops → Backups
  and Overview show *"Offsite copy: <date>, N files, OK"*; Monday's weekly digest includes it; a failure alerts owners
  (`offsite_backup_failed`). The owner keeps the encryption key **outside Cloudflare** (password manager): without it the
  offsite copy can't be read. Until the owner's setup is done it says *"Offsite copy not set up"*. Setup and restore:
  `yondr-ops` README "Offsite copy".
- Downloads of backups with personal data (Christmas card addresses) are **owners only**.
- Restoring for real: [Runbooks → Restore a database](09-runbooks.md#restore-a-database-from-backup).

## Keys calendar and access review

- **Keys**: where every key/token lives, who owns it and when it expires. **Never the key itself.** Reminders at 30,
  14 and 0 days. Current entries include the GitHub token (expires 27 Nov 2027), the Cloudflare API tokens, the Resend
  keys, the Claude API key, the ingest token, the Google sign-in secret, the session signing key, the directory
  service account key, and the offsite backup token and encryption key.
- **Quarterly access review**: on the first weekday of January, April, July and October, Ops opens an issue listing who has admin or elevated roles in every tool and when they were last seen (90+ days unseen are flagged), for an owner to confirm.

## People & roles (owners)

Owners manage every portal's roles in one place: **Ops → People & roles** (`/roles`). A row per person, a column per
portal (Feedback, Asset Library, Ad Campaigns, Marketing Requests, Christmas Cards); pick a role in a cell, confirm
admin- or owner-level changes. Each change is made **by that portal**, through its own API with the owner's own sign-in,
so the portal's rules apply; Ops never writes another tool's database. A portal that's down or refuses shows its reason
in its own column or cell, and the rest keeps working. Every change is logged in the portal ("via Ops") and in the Ops
audit log (`roles.set`). Safety: no changing your own role from Ops; settings owners (`OWNER_EMAILS`) are read-only;
every portal keeps its last owner or admin. Details: `yondr-ops` README "People & roles". Admins don't see this page.

## The daily report, the daily code review and the weekly hygiene report

- **Daily status report** (07:47 New York): a Claude scheduled task writes *where we are, where we need to go, what
  needs to happen*, with numbered items. The owner replies with numbers ("do 2 and 5") in that session, and the agent
  does them, still asking first for the protected list.
- **Daily code review** (03:13 New York, a fresh session each night; owner, 20 Dec 2026): runs every repository's
  checks and tests, compares production with main, and has one reviewer agent per repository read the whole codebase
  for bugs, security and privacy gaps, data-safety and platform-rule breaks and stale docs. Every finding is verified
  before acting. **Obvious bugs are fixed** (branch, test, staging where required, PR, merge, deploy, checked live);
  anything that might be intended, touches a protected area (sign-in, security, schema, config) or needs a choice is
  **sent to the owner as a numbered decision** with a recommendation (phone notification). The owner replies with
  numbers in that session. Scheduled task "overyondrdev.com daily code review".
- **Weekly hygiene report** (Mondays): old branches, dependency updates, CI health, docs drift, idle sessions, risk
  register.
- Ops also emails a **daily digest** to subscribed admins (alerts, issues, directory joiners/leavers).

## Usage and ideas (Ops)

- **Usage** (Ops → Usage): where work waits in each portal, so we know which process to improve. Marketing Requests
  time in each stage (median, 90 %, oldest waiting) and by request type; Ad Campaigns reviews pending and time to first
  review; Asset Library awaiting approval and time to publish, uploads and downloads; Feedback time to first answer and
  to done; Christmas cards % verified (hidden when the card is retired). Read-only from each tool's database, a
  snapshot every night (owners can refresh). **Counts and durations only**: no names, emails, titles or client data.
- **Ideas** (Ops → Ideas, and in Monday's weekly digest): every Monday, the feedback items of type *idea* from the last
  week are grouped into themes per portal by Workers AI, each with a suggested change and rough effort (S/M/L). Only
  the idea text, portal and page go to the AI, with emails and staff names removed. An owner can choose **Approve —
  build it** on a theme: that opens an Ops issue (source *idea*) for the hub to pick up and build. History is kept.

## Email

**Rule: all email sent from overyondrdev.com goes through Resend**, one API key per sending Worker.

| From | Sent by | Notes |
| --- | --- | --- |
| `alerts@overyondrdev.com` ("Yondr Ops") | Ops alerts and digests | No inbox |
| `marketing@overyondrdev.com` ("Yondr Marketing") | Marketing Requests notifications | Replies go to the person who acted |
| `ads@overyondrdev.com` ("Yondr Ad Library") | Ad library review emails and daily reminder | Off until the Worker's `RESEND_API_KEY` is set; replies go to the person who acted |
| `assets@overyondrdev.com` ("Yondr Asset Library") | Asset Library notifications | Off until the Worker's `RESEND_API_KEY` is set; replies go to the person who acted |
| `cards@overyondrdev.com` | Christmas cards | Moving from Cloudflare Email to Resend |

DNS for email (don't change without the owner): Resend DKIM `resend._domainkey`, return-path CNAMEs `send` and
`rsend`, DMARC `p=reject`. If work inboxes don't receive alerts, the company's Google Workspace spam settings need
`overyondrdev.com` on an approved-senders list (IT, Admin console → Gmail → Spam).

### Emails to people: one rule for every portal

**An email has to need the person.** Everything else goes to the portal's bell. Owner's decision, 20 Dec 2026: "I
want to ensure that people aren't receiving too many emails. We need to follow best practices." Applies to Marketing
Requests, Tasks, the Asset Library, the feedback tool and the Ad Library. Ops alerts follow
[Alerts](#alerts-who-gets-what); Christmas cards to clients and the Schedule's guest confirmation are not team
notifications.

**Which emails go out**

| Kind | Examples | When | Can a person switch it off? |
| --- | --- | --- | --- |
| **Asked to act** | approve or review something; answer a question put to you; upload something required; "delivered, please review"; "changes requested" | Right away | No: work would stall. Shown locked in settings, with the reason |
| **Mentioned** | someone @mentions you | After 10 minutes; three or more become one email | Yes (on by default) |
| **Everything else** | status changes, comments on things you follow, new items, assignments that need no reply | Bell only | Optional **daily summary**, off by default, at a time the person picks |

**Limits**

- Never an email about your own action.
- At most **one email per item per person per hour**: later mentions and updates in that hour wait for the next
  email or the summary. **Asks are never held back**: they go right away even if something about the same item went
  out in the last hour (anything waiting may ride along with them). The same ask is never sent twice.
- **Reminders only for asks, at most two**: after 2 working days, then after 5. After that the item shows as overdue
  in the app and the person who asked gets one bell note.
- At most **10 mention emails per person per portal per day**; beyond that they wait for the next daily summary (or
  stay in the bell).
- Reminders and summaries go out on **working days, 8:00–18:00 Eastern**; asks and mentions go out when they happen.
- Empty summaries are never sent.

**Every email**

- A subject that names the item and what is needed ("Approve: Spring webinar brief").
- One clear button to the item, and a plain-text part.
- A line saying why it was sent ("You're getting this because Dana asked you to approve it").
- A footer link to the portal's **Email settings**, plus `List-Unsubscribe` and `List-Unsubscribe-Post` headers that
  turn off that kind of optional email in one click (asks can't be turned off; the link opens settings instead).
- From the portal's own address; Reply-To the person who acted.

**Email settings: each person chooses (owner, 20 Dec 2026: "give them options in their profile for how they want to
receive emails and how frequently so that it's not a one size fits all").** Every portal has the same **Email
settings** on the person's own profile or settings page (reachable from their avatar, and linked from every email).
The defaults are the rule above; each person can change them:

| Kind | Choices (default first) |
| --- | --- |
| **Asked to act** | Email right away · Email twice a day (9:00 and 14:00 Eastern, working days). Never off: work would stall |
| **Mentioned** | Email right away (after 10 minutes, bundled) · Hourly roundup · Daily roundup · Weekly roundup · Off (bell only) |
| **Everything else** | Off (bell only) · Daily roundup · Weekly roundup |

- **Roundups**: daily at an hour the person picks (8:00–18:00 Eastern, default 9:00); weekly on a day and hour they pick
  (default Monday 9:00); **Only on working days** (default on). A roundup is one email listing everything since the
  last one; it is never sent empty. A person on a roundup gets no separate emails for that kind.
- **Subscribe** is turning a kind on (or a roundup on) here; the one-click **unsubscribe** in an email sets that kind to
  Off (asks can't be turned off; their link opens Email settings). Changes take effect for the next email.
- The limits above still apply to "right away" emails (own actions never, one per item per hour except asks, ten
  mention emails a day). The one-click unsubscribe link is the only path a portal serves without sign-in (owner's OK,
  20 Dec 2026): a signed token that can only turn one optional kind off for the person it names.

## When something breaks

1. Check **Ops → Overview** and the incident: which site, since when, what the check saw.
2. Signed-out exposure (`site_exposed`) is the most urgent: roll back the last deploy (Ops → Deploys), then find
   the cause.
3. Site down after a deploy: roll back, then fix forward through a pull request.
4. Tell the hub session (or the area session) what happened. Incidents and fixes stay in the Ops log.
