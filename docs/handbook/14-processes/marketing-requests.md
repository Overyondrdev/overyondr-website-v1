# Marketing Requests: process map

`requests.overyondrdev.com` · repo `Overyondrdev/marketing-request-portal` · checked against `main` at `70560ff`
(3 Dec 2026).

## Purpose and who uses it

Anyone at Yondr asks the marketing team for work (a deck, a case study, ads, an event kit…) with a structured brief.
A manager approves it, marketing produces it, and the requester reviews and accepts it.

**Roles** (one per person, stored in D1 `users.role`; `src/lib/users.ts`, ranks in `public/js/shared/workflow.js`):

| Role | Who | Adds |
| --- | --- | --- |
| Requester | Everyone who signs in (the default) | Ask for work, answer questions, review and accept |
| Marketing | Given by an admin | See every submitted request, pick up and produce work, internal notes, reports |
| Lead | Given by an admin | Approve on anyone's behalf, assign to others, request-type settings, people, all reports |
| Admin | Given by an admin; owners are always admins | Change roles |

**Relations to one request** (these decide most actions, not the role alone): **requester** (who created it),
**approver** (chosen on the request; defaults to the requester's manager from their profile), **assignee** (the
marketing person doing it) and **watchers** (followers).

"Approver" is not a role. People have an approver flag that the pickers use, but see the gaps below. Owners
(`OWNER_EMAILS` secret) are always admins and approvers and can't be changed in the portal.

There are 25 request types in 8 categories (`public/js/shared/catalog.js`). Two skip approval by default
(**internal communication** and **brand files or templates**); all others need it. Leads can change this per type.

## The process

1. **Draft.** The requester picks a type and fills the brief. The draft is private to them. They can delete it (a hard
   delete, files included).
2. **Submit.** The server checks the brief's required answers, a title of 3+ characters, a due date that is not in the
   past, and an approver who is not the requester. It scores the brief (`brief_score`).
   - If the type needs approval and the requester is not a lead or admin → **Awaiting approval**.
   - Otherwise (type doesn't need approval, or the requester is a lead/admin) → straight to **In marketing queue**.
3. **Approve or decline.** The approver, or any lead/admin, decides. Nobody approves their own request (admins are
   the exception). Declining needs a note → **Not approved**; the requester revises and **resubmits**, or cancels.
4. **Routing after approval.** If the type has a default assignee, the request is assigned to them. If not, every lead
   and admin is told it needs an owner. If it already had an assignee, they are told it can start.
5. **Assign.** A marketing person can take the request themselves; only leads/admins assign it to someone else. The
   assignee must have the Marketing role or higher (or be an owner).
6. **Start work** (any marketing person, from the queue). They must give an estimated delivery date (not in the past).
   If nobody was assigned, the starter becomes the assignee → **In production**. The estimate can be changed later by
   the assignee or a lead.
7. **Questions.** Anyone involved can comment. Marketing (or the approver) can ask a **blocking question** while the
   request is awaiting approval, queued, in production or on hold → **Question for requester**. When the person asked
   (or the asker) replies, the question is resolved; when the last blocking question is answered, the request goes
   back to where it was. Marketing can also write **internal notes** that only marketing sees.
8. **Send for review** (the assignee or any marketing person). Needs a note, plus files for this round or a link
   (for example the ad library) → **In review**.
9. **Review.** The requester (or the approver) **requests changes** with a note → back to **In production**, round
   +1. The requester **accepts** (optionally rating 1–5) → **Delivered**. The assignee or a lead can also **mark it
   delivered** from In review or In production without the requester's acceptance.
10. **Hold / resume.** The assignee or a lead can put a queued or in-production request **On hold** (note needed) and
    resume it to where it was.
11. **Cancel / reopen / rate.** The requester or a lead can cancel any open request (note needed) → **Cancelled**. A
    delivered request can be **reopened** by the requester, assignee or a lead (note needed) → In production. The
    requester can rate a delivered request.

Every action is checked against the request's current status, written to the event log, and applied only if nobody
changed the status in the meantime (otherwise "Someone else just updated this request").

```mermaid
flowchart LR
  draft([Draft]) -->|submit: requester| pa[Awaiting approval]
  draft -->|submit, no approval needed:<br/>type setting or lead/admin| ap
  pa -->|approve: approver or lead| ap[In marketing queue]
  pa -->|decline + note: approver or lead| rj[Not approved]
  rj -->|resubmit: requester| pa
  ap -->|start + estimate: marketing| ip[In production]
  ip -->|send for review + files/link: assignee or marketing| ir[In review]
  ir -->|request changes + note: requester or approver| ip
  ir -->|accept: requester| done([Delivered])
  ir -->|mark delivered: assignee or lead| done
  ip -->|mark delivered: assignee or lead| done
  ap -->|hold + note: assignee or lead| oh[On hold]
  ip -->|hold + note| oh
  oh -->|resume: back to prior| ip
  pa -.->|blocking question: marketing or approver| ni[Question for requester]
  ap -.-> ni
  ip -.-> ni
  ni -.->|last blocking question answered: back to prior| ip
  done -->|reopen + note: requester, assignee or lead| ip
  pa -->|cancel + note: requester or lead| cx([Cancelled])
  ip -->|cancel| cx
```

(On hold and Question for requester return to the status they came from; the chart shows the most common one. Cancel
is allowed from every open status.)

## Who is told, and what needs action

Every notification goes to the in-app bell. Email (Resend) goes out only when `EMAIL_ENABLED` is `on` and the
`RESEND_API_KEY` secret is set. Emails marked **action** always send; the others respect each person's "Email me
updates" setting and are not emailed to deactivated people. Slack (optional `SLACK_WEBHOOK_URL`) gets the items marked
Slack. The person who acted is never notified of their own action.

| When | Who | Action? |
| --- | --- | --- |
| Submitted for approval | Approver | **Action** (approve) |
| Approved | Requester | Update |
| Approved, type has a default assignee | That assignee (+ Slack) | **Action** |
| Approved, nobody assigned | Every lead and admin (+ Slack) | **Action** (assign it) |
| Declined | Requester | **Action** (revise) |
| Assigned to someone else | New assignee; requester gets an update | **Action** for the assignee |
| Started | Requester | Update; **action** if the estimate is after the due date |
| Estimate changed | Requester and everyone involved | As above |
| Question asked | The person asked; others involved get an update | **Action** |
| Comment or answer | Everyone involved (leads too if approved but unassigned) | Update |
| Internal note | Marketing people involved (leads if unassigned) | Update |
| Sent for review | Requester and everyone involved except the assignee | **Action** (review) |
| Changes requested | Assignee, or every lead if unassigned | **Action** |
| Accepted / marked delivered | Assignee and everyone involved / requester and everyone involved | Update |
| On hold, resumed | Requester | Update |
| Cancelled, reopened | Everyone involved | Update / **action** for reopen |
| Rated | Assignee | Update |
| Added as a watcher by someone else | That person | Update |

**Reminders** (cron on weekdays at 14:05 and 19:05 UTC, at most once a day per request and kind; `src/cron.ts`):
approval waiting 2+ business days → approver (and all leads after 4); blocking question unanswered 2+ days → the person
asked; in review 3+ days → requester; due within 2 business days → assignee (or leads); overdue → assignee (or leads,
+ Slack) daily; past the assignee's own estimate → assignee.

## Permissions (enforced by the Worker)

"Involved" = requester, approver, assignee or watcher. Everyone else gets 404 for a request they can't see.

| Action | Requester | Approver | Assignee | Marketing | Lead | Admin |
| --- | --- | --- | --- | --- | --- | --- |
| See a draft | own | – | – | – | – | – |
| See a submitted request | own | yes | yes | all | all | all |
| Create, submit, resubmit, delete own draft | yes | – | – | yes | yes | yes |
| Edit the brief | draft, awaiting approval, question, not approved | – | – | any open request | any open | any open |
| Change title, due date, priority | with the brief | – | – | open requests | open | open |
| Change the approver | before approval | – | – | – | yes | yes |
| Approve / decline | never own | yes | – | – | yes (not own) | yes (own too) |
| Assign to self / to others | – | – | – | self | both | both |
| Start work | – | – | – | yes | yes | yes |
| Update estimate | – | – | yes | – | yes | yes |
| Send for review | – | – | yes | yes | yes | yes |
| Request changes | yes | yes | – | – | – | – |
| Accept | yes | – | – | – | – | – |
| Mark delivered, hold, resume | – | – | yes | – | yes | yes |
| Cancel | yes | – | – | – | yes | yes |
| Reopen | yes | – | yes | – | yes | yes |
| Ask a blocking question | – | while awaiting approval / with marketing | yes | yes | yes | yes |
| Internal notes | – | – | if marketing | yes | yes | yes |
| Add reference files / deliverables | reference | reference | – | both | both | both |
| Remove a file | own | own | own | own | any | any |
| Add other watchers | yes | – | – | yes | yes | yes |
| Reports and export | – | – | – | own rows only | all | all |
| People: approver flag, manager, department, active | – | – | – | – | yes | yes |
| People: change roles | – | – | – | – | – | yes (not own, not owners) |
| Request types: on/off, default assignee, needs approval | – | – | – | – | yes | yes |

## Where the rules live

| Rule | File |
| --- | --- |
| Statuses, stages, roles, every action's from-statuses and who may take it, visibility, brief editing | `public/js/shared/workflow.js` (shared by browser and Worker) |
| Request types, fields, required answers, brief score, business days, default "needs approval" | `public/js/shared/catalog.js` |
| Action handlers, submit checks, routing after approval, watchers, list scopes | `src/api/requests.ts` |
| Comments, questions, blocking/unblocking, internal notes | `src/api/conversation.ts` |
| Files (reference vs deliverable, removal) | `src/api/files.ts` |
| People, roles, type settings (per-type overrides in D1 `type_settings`) | `src/api/admin.ts`, `src/lib/users.ts`, `src/lib/requests.ts` (`effective()`) |
| Notifications (bell, email, Slack) | `src/lib/notify.ts` |
| Reminders and their schedule | `src/cron.ts`, `wrangler.jsonc` `triggers.crons` |
| Reports | `src/api/reports.ts` |
| Database | `migrations/` (new numbered file per change) |

## How to change this process

1. **New or changed step, or who may take it** → `ACTIONS` (and `can()`, `waitingOn()`, `STAGE_OF` if needed) in
   `public/js/shared/workflow.js`, then the matching `case` in `act()` in `src/api/requests.ts` (side effects and
   notifications). The browser picks the buttons up from `availableActions()`.
2. **New request type or field** → `TYPES` in `public/js/shared/catalog.js`. Keep type and field ids stable: they are
   stored in briefs. Whether a type needs approval: `requiresApproval` there (default) or the lead's per-type setting.
3. **Who is told** → the `notify()` calls in `src/api/*.ts` and `src/cron.ts`; mark it `actionNeeded` if the recipient
   must act.
4. **Tests**: `test/shared.test.ts` (workflow rules), `test/api.test.ts` (request lifecycle through the Worker). Run
   `npm run check`.
5. **Staging first**: try the change as every affected role on staging with the end-to-end tests
   ([Runbooks](../09-runbooks.md#add-staging-and-end-to-end-tests-to-a-portal)), then update this map, the in-app help
   (`public/js/views/help.js`) and the README in the same PR.

## Known gaps and friction

- **The approver flag isn't enforced.** Any `@overyondr.com` address can be set as a request's approver (the server only
  checks it's a Yondr address and not the requester); the flag only shapes the picker.
- **Leads and admins skip approval** on their own requests: their submissions go straight to the queue.
- **Ownership is loose in production.** Any marketing person can start a request or send it for review, even when it is
  assigned to someone else; starting doesn't reassign.
- **"Mark delivered" bypasses the requester.** The assignee or a lead can close a request from In production or In
  review without the requester accepting.
- **No reminders for some waits.** Not approved and On hold have no reminders, so a declined request can stay open
  indefinitely; Question for requester can't be used while a request is In review.
- **"Request changes" only tells the assignee** (or leads), not the watchers.
- **Deactivating a person doesn't remove access.** `active = 0` stops update emails and removes them from pickers and the
  leads list; their role and permissions stay.
- **Email depends on a setting.** With `EMAIL_ENABLED` off, every notification is in-app only.
- **Not connected to the Asset Library's requests**, which are a separate queue (see [Asset Library](asset-library.md)).
