# Feedback: process map

`feedback.overyondrdev.com` (widget on other sites, dashboard at `/admin`) · repo `Overyondrdev/yondr-feedback` ·
checked against `main` at `2ad31a1` (3 Dec 2026).

## Purpose and who uses it

One script tag (`widget.js`) lets anyone signed in leave feedback on a site or tool: a type, a priority, a message,
screenshots and the part of the page they were on. Admins triage it in the dashboard. New bugs are reported to Yondr
Ops for auto-fix triage.

**Roles** (`src/auth.js`, D1 `admins`; **this is also the Yondr Ops admin list**):

| Role | Who | Can |
| --- | --- | --- |
| Staff | Every signed-in person | Send feedback; see, edit and withdraw **their own** while it is New; comment and vote on their own |
| Admin | A row in `admins` | See and change everything, internal notes, stats, AI summary, export, browser errors, manage admins |
| Owner | A row in `admins` with role `owner` | Same, plus make or remove owners |

**Where the widget is embedded today:** the Dev Portal (`portal`), V1 (`v1`), V2 (`v2`) and Marketing Requests
(`requests`). Each item records its **project**, and optionally an **asset** (one item inside it) and a **topic**.

## The process

1. **Send** (staff, in the widget). Type: bug, design, content, idea, question, praise or other. Priority: low,
   normal, high or critical. Status starts at **New**. Up to 6 screenshots.
2. **Report to Ops** (automatic, if `OPS_INGEST_TOKEN` is set): every new item, and every change of **type or
   priority**, is sent to Ops (`/api/autofix/feedback`) with personal data removed. An item created as, or raised to,
   **critical** also raises a `feedback_critical` alert in Ops. Ops decides what happens (see [Yondr Ops](yondr-ops.md)).
3. **While New**, the author can edit the message, title, type and priority, or withdraw it (deleted).
4. **Triage** (admins, dashboard): set status, priority, type, topic, assignee and tags; comment publicly or add
   internal notes. Statuses: **New → In review (`reviewing`) → Agreed → Planned → Done**, or **Won't do**. Any status
   can be set from any other; the server doesn't enforce an order.
5. **Author follows up** in the widget's *My feedback* tab: public comments and status changes show there.
6. Admins can open an Ops issue from an item (in Ops, "From feedback item"). The dashboard links each item to its
   auto-fix entry in Ops.

```mermaid
flowchart LR
  w[Widget: anyone signed in] --> n[New]
  n -->|edit or withdraw: author| n
  n -->|admin| rv[In review]
  rv -->|admin| ag[Agreed]
  ag -->|admin| pl[Planned]
  pl -->|admin| dn([Done])
  rv -->|admin| wd([Won't do])
  n -.->|created, or type/priority changed| ops[Yondr Ops triage]
  n -.->|critical| al[feedback_critical alert]
```

(Admins can move an item between any two statuses; the chart shows the intended path.)

## Who is told, and what needs action

- **Ops** is told about new items and type/priority changes (server to server), and raises `feedback_critical` to
  its subscribers for critical items.
- **The author is not emailed.** Replies and status changes appear in the widget's *My feedback* tab next time they
  open it.
- **Admins are not emailed** about new feedback by this tool; they see it in the dashboard.
- **The assignee field is free text** and nobody is notified about it.

## Permissions (enforced by the Worker)

| Action | Staff | Admin | Owner |
| --- | --- | --- | --- |
| Send feedback, report browser errors | yes | yes | yes |
| See an item, its screenshots and public comments | own | all | all |
| Edit message, title, type, priority | own, while New | any | any |
| Change status, topic, assignee, tags | – | yes | yes |
| Withdraw (delete) an item | own, while New | any | any |
| Comment / vote | own items | any | any |
| Internal notes, activity log, votes of others | – | yes | yes |
| Stats, AI summary, export, browser-error list | – | yes | yes |
| Add or remove admins | – | yes (not self) | yes |
| Make, change or remove an owner | – | – | yes |

State changes need `X-Yondr-Feedback: 1` and an allowed `Origin` (`*.overyondrdev.com`).

## Where the rules live

| Rule | File |
| --- | --- |
| Statuses, types, priorities, visibility (`canSee`), what each person may edit, admin rules (`adminChangeProblem`) | `src/api.js` |
| What is sent to Ops and when (`opsCallsFor`), redaction | `src/ops.js` |
| Browser errors | `src/client-errors.js` |
| Who is admin | `src/auth.js` |
| CORS and CSRF | `src/http.js` |
| Status names on screen | `public/admin.js` (`STATUS`), `public/widget.js` |
| Where the widget is embedded | each site: V1 `src/worker/index.js` (`withWidget`), V2 `worker/index.js`, Marketing Requests `public/index.html` |

## How to change this process

1. Statuses or edit rules: `STATUSES` and `updateFeedback` in `src/api.js`, plus `STATUS` in `public/admin.js` and
   the widget. Keep the API backwards compatible (open widgets update within 5 minutes; add fields, don't rename).
2. What reaches Ops: `opsCallsFor` / `opsPayload` in `src/ops.js` (a contract with yondr-ops; change both sides).
3. Tests: `test/` (`node --test`); run `npm run check`, `npm test`, `npm run deploy:dry`.
4. Staging first with end-to-end tests ([Runbooks](../09-runbooks.md#add-staging-and-end-to-end-tests-to-a-portal));
   update the README (it is the help for embedding teams) and this map in the same PR.

## Known gaps and friction

- **Staff only see their own feedback**, so they can't see whether something was already reported, and votes ("Most
  agreed") can only come from the author and admins.
- **No notifications to authors or admins.** Status changes and replies wait in the widget; new feedback waits in the
  dashboard.
- **Status changes aren't sent to Ops.** Marking an item *Won't do* doesn't stop a queued auto-fix, and a verified
  auto-fix doesn't mark the item *Done*; someone has to update both.
- **The assignee is free text** with no notification; Ops issues have real assignment.
- **The widget isn't on Ad Campaigns, Asset Library or Christmas cards**, so feedback about them has no channel.
- **Admins can hard-delete** any item (screenshots, comments and votes go too; the activity log keeps a short excerpt).
