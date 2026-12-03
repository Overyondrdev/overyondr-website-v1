# Yondr Ops: process map

`ops.overyondrdev.com` · repo `Overyondrdev/yondr-ops` · checked against `main` at `c4ea67f` (3 Dec 2026). The
repository README has full detail; this page is the process view. Auto-fix for non-technical readers:
[Auto-fix](../07-auto-fix.md).

## Purpose and who uses it

Ops watches every overyondrdev.com site, alerts people when something breaks, keeps one list of issues that need a
person, runs auto-fix (with the owner's approval of every fix), and backs up every database nightly.

**Roles** (`src/auth.js`): Ops reads the Feedback tool's `admins` table; there is one admin list.

| Role | Who | Can |
| --- | --- | --- |
| Staff | Any signed-in person not in the admin list | Only the Status page (`/status`) |
| Admin | Feedback/Ops admin | Everything in the dashboard except the owner-only actions below |
| Owner | Feedback/Ops owner | + Settings (kill switches, budget, retention), approve or reject each auto-fix, approve extra spend, roll back a Worker, run a restore drill, run the offsite copy, download backups with personal data, open an access review, add outside alert addresses, remove keys |

## The processes

### 1. Monitoring → incident → alert → issue

1. Every 5 minutes Ops runs its checks (`src/checks.js`): every site's sign-in gate, Cloudflare settings (Access
   Bypass, seats, inventory, usage), deploys and error rates.
2. A check that starts failing opens an **incident** and an **issue** (source `incident`); alerts go out on the change
   (down, exposed, changed, resolved), and every 60 minutes while a critical problem lasts.
3. When the check passes again, the incident resolves and its issue is set to **resolved** automatically (unless
   someone already closed it).

### 2. Issues (one list of things that need a person)

Sources: incident, deploy (failed build or regression), auto-fix (failed or reverted), security (quarterly access
review), feedback (admin creates one from a feedback item) and manual. Statuses: **open → in progress → blocked →
resolved / won't fix**; admins set any status, priority, assignee (anyone in the directory) and due date, and comment.
Every change is in the append-only timeline.

### 3. Auto-fix (feedback bug → fix → owner approval → live)

1. The Feedback tool reports a new item (or a type/priority change).
2. **Triage** (`src/triage.js`): not a bug → *rejected*. Project not mapped to a repository, or Workers AI says
   subjective or unsure, or the repo has no auto-fix workflow → *triaged* (a person decides). Objective → *queued*.
   Admins can override with *Mark objective / Mark subjective*.
3. **Start** (if the kill switch `autofix_enabled` is on and spend is under the pause level): critical at once (≤ 10 an
   hour), others by the 5-minute run (default ≤ 3 an hour). Ops opens a GitHub issue labelled `autofix`.
4. **Fix and guard** (GitHub Actions in the target repo): Claude edits and builds; mechanical guardrails (no sign-in,
   config, CI or dependency files; ≤ 10 files, ≤ 200 lines); a PR opens → *awaiting approval*.
5. **Owner decides** in Ops: *Approve and publish* (auto-merge for exactly that commit) or *Reject* (PR closed, an
   issue for a person). Never timed out.
6. **Verify**: Ops watches the deploy and the site checks for 15 minutes → *verified*, or an **automatic revert**.
   Admins can revert any merged fix in one click.
7. **Feedback follows** (`src/feedbackloop.js`): verified → the feedback item is set to Done with "Fixed automatically
   — live since <date>"; reverted or rejected → back to In review with a comment. Through the feedback tool's API
   (service binding, ingest token, CSRF header), audited; retried by the 5-minute run if it fails.
8. **Feedback closed first**: the item marked Done / Won't do or deleted while the fix is *queued* or *triaged* →
   *cancelled*; while it is under way → only marked, owners get `autofix_feedback_closed`, approving needs an extra
   confirmation. Nothing is merged, closed or reverted automatically. Reopened → a cancelled fix is triaged again.

```mermaid
flowchart TD
  fb[Feedback item: new, or type/priority changed] --> tr{Triage}
  tr -->|not a bug| rej([rejected])
  tr -->|subjective, unsure, unmapped project, no workflow| tri[triaged: a person decides]
  tr -->|objective| q[queued]
  q -->|kill switch on, budget OK| fx[fixing: GitHub issue + workflow]
  fx -->|guardrails pass, PR open| aw[awaiting approval]
  fx -->|needs a human / failed| fl([failed + issue])
  aw -->|owner: Approve and publish| mg[merged]
  aw -->|owner: Reject| orj([owner_rejected + issue])
  mg --> dp[deployed]
  dp -->|15 min fine| ok([verified])
  dp -->|build or site check fails| rv([reverted + issue])
  ok -->|admin: Revert| rv
  q -->|feedback closed or deleted| cx([cancelled])
  aw -.->|feedback closed: owner told| aw
  ok -.->|feedback item → Done| fbk[Feedback item]
  rv -.->|feedback item → In review| fbk
  orj -.->|feedback item → In review| fbk
```

### 4. Backups

Nightly (03:17 UTC) every D1 database is copied to R2, with retention; a weekly encrypted offsite copy on Sundays; a
monthly restore drill into a scratch database. Ops never deletes live data; only backup files are removed by retention.
Christmas-card backups hold personal data: only owners download them.

## Who is told, and what needs action

Alerts go by email (and Slack if configured) to **subscribers**: each person's rules choose alert types, minimum
severity and quiet hours. The full table is in the README "Alert types and default routing". The ones that need action:

| Alert | Who | Action |
| --- | --- | --- |
| `site_down`, `site_exposed` | Owners always + subscribers | Fix now (critical; repeats hourly) |
| `autofix_awaiting_approval` | Owners always (reminder every 24 h) | Approve or reject the fix |
| `autofix_feedback_closed` | Owners always (quiet hours respected) | The feedback was closed while its fix is under way: usually Reject |
| `autofix_budget_paused` | Owners always, ignores quiet hours | Approve more spend, or wait for next month |
| `issue_assigned` | Only the assignee | Work the issue |
| `issue_critical` | Owners always | Triage |
| `key_expiring` | Owners + the key's owner | Rotate the key |
| `restore_drill_failed`, `backup_failed`, `offsite_backup_failed` | Owners (+ subscribers) | Check backups |
| `deploy_failed`, `deploy_regression`, `autofix_failed`, `autofix_reverted` | Subscribers | Look at the issue opened |
| `daily_digest` | Subscribers | Read |

The quarterly access review opens an issue assigned to an owner, announced to every owner, due in 14 days.

## Permissions (enforced by the Worker)

| Action | Staff | Admin | Owner |
| --- | --- | --- | --- |
| Status page | yes | yes | yes |
| Overview, checks, alerts, errors, deploys, backups list, people directory | – | yes | yes |
| Run checks now, mute, manage alert subscribers (work addresses) | – | yes | yes |
| Issues: create, edit, assign, comment, create from feedback | – | yes | yes |
| Auto-fix: mark objective/subjective, revert | – | yes | yes |
| Auto-fix: approve and publish / reject | – | – | yes |
| Approve more auto-fix spend; Settings | – | – | yes |
| Roll back a Worker, run a restore drill, run the offsite copy | – | – | yes |
| Download a backup with personal data | – | – | yes |
| Add/remove Feedback & Ops admins (via the Feedback API) | – | yes | yes (owners too) |
| Open an access review by hand, remove keys, add outside alert addresses | – | – | yes |

State changes need `X-Yondr-Ops: 1` and Ops' own `Origin`.

## Where the rules live

| Rule | File |
| --- | --- |
| What is checked, `PROJECT_REPOS`, `AUTOFIX_TARGETS` | `src/checks.js` |
| Incidents, alert on change, reminders, mutes | `src/state.js`, `src/monitor.js` |
| Alert types, default routing, owners-always rules | `src/alerts.js` (`EVENTS`) |
| Issues | `src/issues.js` |
| Auto-fix triage and classifier | `src/triage.js`, `src/classify.js` |
| Owner approval | `src/approval.js` |
| Feedback ↔ auto-fix (cancel, mark, update the item) | `src/feedbackloop.js` |
| Watch, verify, automatic revert | `src/verify.js`, `src/autofix.js`, `src/github.js` |
| Spending | `src/budget.js` |
| Backups, drill, offsite | `src/backups.js`, `src/drill.js`, `src/offsite.js`, `src/daily.js` |
| Who is admin/owner; owner-only routes | `src/auth.js`, `src/api.js` (`ownerOnly`) |
| The owner's auto-fix rules | `docs/OPERATIONS.md` §6.3 in this repository (overyondr-website-v1) |

## How to change this process

1. Auto-fix rules are the owner's: change `docs/OPERATIONS.md` §6.3 first (owner approval), then `src/triage.js` /
   `src/approval.js` / `src/budget.js`, and the workflows in each target repo (`FORBIDDEN` identical in `autofix.yml`
   and `autofix-guard.yml`).
2. New alert type → `EVENTS` in `src/alerts.js` and the README. New site → one line in `GATE` in `src/checks.js`.
3. Tests: `test/triage.test.js`, `test/verify.test.js`, `test/approval.test.js`, `test/budget.test.js`,
   `test/issues.test.js`, `test/alerts.test.js`. Run `npm run check`, `npm test`, `npm run deploy:dry`.
4. Staging first with end-to-end tests ([Runbooks](../09-runbooks.md#add-staging-and-end-to-end-tests-to-a-portal)); keep
   3 crons. Update the README, [Operations](../06-operations.md) / [Auto-fix](../07-auto-fix.md) and this map.

## Known gaps and friction

- **Auto-fix only reaches the websites.** Only website V1 and V2 have the workflows; bugs in every other portal are
  *triaged* to a person. The Asset Library has no project mapping at all.
- **Every fix waits for an owner**, including critical ones; a single owner away means fixes queue up (reminders every
  24 hours, never timed out).
- **Issues and feedback are two lists.** An issue is created from a feedback item by hand, by number.
- **The admin list lives in the Feedback tool**, so Ops access depends on that tool and its database.
