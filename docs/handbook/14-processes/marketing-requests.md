# Marketing Requests: process map

`requests.overyondrdev.com` · repo `Overyondrdev/marketing-request-portal` · checked against `main` after the
approver, ownership and deactivation rules and the process settings (3 Dec 2026); intake and tracking redesign
(marketing-request-portal PR #21, 9 Dec 2026), including round 4: requester profiles, the restructured brief, drafts,
the three groups and collaborative projects.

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
**approver** (the requester's direct manager from their profile; not asked on the brief), **assignee** (the
marketing person doing it), **watchers** (followers) and **project collaborators** (people the owner of the request's
project invited).

**Requester profile** (`src/lib/profile.ts`, page *Your profile*): name, email, role or title, vertical (Education,
Entertainment, Commercial, Special Events) or operational department, region (Sales and Account Relations only) and
direct manager. The people directory (handbook 05) wins wherever it has a value and is read-only in the portal; the
person fills in the rest and confirms once, on their first request. Nothing is guessed. Each request keeps a snapshot
of these at submit (*Requested by*).

"Approver" is not a role. People have an **approver flag** (set by leads under People & routing). Only people with the
flag, marketing leads, admins and owners can be chosen as a request's approver, and the Worker checks it on every save,
at submission and when approving: a named approver whose flag is removed can no longer approve (a lead can, on their
behalf). Owners (`OWNER_EMAILS` secret) are always admins and approvers and can't be changed or deactivated in the
portal.

**Deactivated people** (People & routing → Active off) lose their role and approver flag (audited). They can still sign
in and read their own requests, but can't act on any request, create one, or be chosen as approver, assignee or default
owner, and get no email. Nothing is deleted: what waits on them stays visible to leads, who change the approver
(*Change* next to Approver on the request) or reassign the work.

There are 25 request types in 8 categories (`public/js/shared/catalog.js`). Two skip approval by default
(**internal communication** and **brand files or templates**); all others need it. Leads can change this per type.

## The process

1. **Draft.** The requester says what they need on Home ("What do you need from Marketing?": the intent search suggests
   the type, or they pick a card or *Something else*) and fills the brief in six focused steps (Goal, Details, Message,
   Timing, References, Summary; `FLOW_STEPS` in `catalog.js`). Step 1: the request's name, one *In your own words*
   box (what, what they need, why, who for), and the audiences, their vertical's first. *Suggest answers from this*
   offers answers to the other questions to accept, edit or skip (Workers AI, grounded by the Worker; a local pass
   without AI; nothing is filled in without their click). Each uploaded file says why it is there (reference,
   use in the design, a brand or partner requirement, or other with a note). The draft autosaves, files included, and
   is private to them. It is deleted (a hard delete, files included) only from *My requests → Drafts*, after a dialog
   that needs *I understand* ticked; the API refuses a delete without that confirmation. The page records the time
   spent on the brief (Reports → *Time to submit a brief*). *Part of a project?* (optional, first step) files it in a
   project they belong to or creates one inline.
2. **Submit.** The server checks the brief's required answers, a title of 3+ characters, a due date that is not in the
   past, and an approver who is not the requester and may approve (flag, lead or admin; active): their direct manager
   unless one was set before. It snapshots the requester's profile onto the request and scores the brief
   (`brief_score`).
   - If the type needs approval → **Awaiting approval**, unless the requester is a lead or admin and the process
     setting *leads skip approval* is on (the default).
   - Otherwise → straight to **In marketing queue**.
3. **Approve or decline.** The approver (while they have the approver flag), or any lead/admin, decides. Nobody
   approves their own request; admins may while *leads skip approval* is on. Declining needs a note → **Not
   approved**; the requester revises and **resubmits**, or cancels. A lead can change the approver while the request
   waits; the new approver is told.
4. **Routing after approval.** If the type has an active default assignee, the request is assigned to them. If not,
   every lead and admin is told it needs an owner. If it already had an assignee, they are told it can start.
5. **Assign.** A marketing person can take the request themselves; only leads/admins assign it to someone else. The
   assignee must be active with the Marketing role or higher (or be an owner).
6. **Start work.** Unassigned work: any marketing person, who becomes the assignee. Assigned work: only the assignee or
   a lead. They must give an estimated delivery date (not in the past) → **In production**. The estimate can be changed later by
   the assignee or a lead.
7. **Questions.** Anyone involved can comment. Marketing (or the approver) can ask a **blocking question** while the
   request is awaiting approval, queued, in production or on hold → **Question for requester**. When the person asked
   (or the asker) replies, the question is resolved; when the last blocking question is answered, the request goes
   back to where it was. Marketing can also write **internal notes** that only marketing sees.
8. **Send for review** (the assignee or a lead; any marketing person if nobody is assigned). Needs a note, plus files for this round or a link
   (for example the ad library) → **In review**.
9. **Review.** The requester (or the approver) **requests changes** with a note → back to **In production**, round
   +1. The requester **accepts** (optionally rating 1–5) → **Delivered**. While the process setting *mark delivered
   without acceptance* is on (the default), the assignee or a lead can also **mark it delivered** from In review or In
   production without the requester's acceptance; when it is off, only the requester's acceptance closes it.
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
  draft -->|submit, no approval needed:<br/>type setting, or lead/admin if setting on| ap
  pa -->|approve: approver or lead| ap[In marketing queue]
  pa -->|decline + note: approver or lead| rj[Not approved]
  rj -->|resubmit: requester| pa
  ap -->|start + estimate: assignee or lead;<br/>anyone in marketing if unassigned| ip[In production]
  ip -->|send for review + files/link: assignee or lead| ir[In review]
  ir -->|request changes + note: requester or approver| ip
  ir -->|accept: requester| done([Delivered])
  ir -->|mark delivered: assignee or lead, if setting on| done
  ip -->|mark delivered: assignee or lead, if setting on| done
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

## Projects, "Your work" and follow-ups

- **Projects** group related requests (e.g. *Back-to-school 2027*: a flyer, a parent email, social posts): D1
  `projects` (migration `0005`), `requests.project_id`. The owner invites colleagues (`project_members`, migration
  `0006`; they are told in the portal and by email) and removes them; a member may leave. Owner and members see every
  submitted request in the project (listed under *Following*), add their own and comment; only each request's
  requester accepts its work, and approval stays with its approver. Marketing, leads and admins see every project
  (filters by requester, department, status); anyone else gets 404 for the project and its requests. The owner and
  leads edit a project (`canViewProject`, `canEditProject`, `canManageMembers`, `canFileRequest`, `canView` in
  `workflow.js`). A project page shows its people, progress, each request with the tracker and next action, and one
  timeline; *Add a request to this project* starts a brief with the project's goal, audiences and date prefilled.
- **My requests** and **Following** are grouped *Drafts · In progress · Delivered* (Following has no drafts), each
  request tagged *Awaiting approval*, *Queued*, *In progress*, *Question for you*, *Ready for your review*… plus
  *Overdue* or *No update for n days* (`groupOf()`, `stageTag()`); Home and Your work use the same words.
- **Your work** is a right-hand column on Home, request pages and projects (a drawer on the brief, which takes the full
  width, and a sheet on smaller screens): *Waiting on you* pinned on top, then projects, then *In progress* and
  *Delivered*; marketing also sees follow-ups and overdue work.
- **Ask for an update** (`follow_up`): the requester, while the request is with the approver or marketing, once a day
  per request. It posts a flagged note in the conversation and tells the approver (while awaiting approval), the
  assignee, or every lead if unassigned (*action*). Any reply from them answers it.
- **Quiet requests**: no update from anyone but the requester for `stale_days` working days (process setting, default
  5, 2–30; admins change it) while pending approval, queued or in production. Cards say *No update for n days* and
  offer *Ask for an update*; the reminders cron sends whoever has it one reminder, at most once a week.

## Trying each role on staging (owners)

On https://staging-requests.overyondrdev.com an owner signed in with their own account sees a staging-only bar at the
top: **Requester · Approver · Worker** switch the whole portal to Sam Requester, Morgan Manager or Dana Designer
(fictional people; a 2-hour test session, the owner's own session kept), **Back to me** returns, and **Walkthrough**
(`/__staging/flows`) lists each role's flow step by step, with **Reset the demo**. None of it exists in production
(`src/lib/staging-roles.ts`; README "Staging").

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
| Asked for an update (requester) | The approver while awaiting approval, else the assignee, else every lead | **Action** |
| Quiet for `stale_days` working days (cron, at most weekly) | The same people | **Action** |
| Added as a watcher by someone else | That person | Update |
| Invited to a project | That person | Update |

**Reminders** (cron on weekdays at 14:05 and 19:05 UTC, at most once a day per request and kind; `src/cron.ts`):
approval waiting 2+ business days → approver (and all leads after 4); blocking question unanswered 2+ days → the person
asked; in review 3+ days → requester; due within 2 business days → assignee (or leads); overdue → assignee (or leads,
+ Slack) daily; past the assignee's own estimate → assignee.

## Permissions (enforced by the Worker)

"Involved" = requester, approver, assignee or watcher. A project's owner and members also see its submitted requests.
Everyone else gets 404 for a request they can't see.

| Action | Requester | Approver | Assignee | Marketing | Lead | Admin |
| --- | --- | --- | --- | --- | --- | --- |
| See a draft | own | – | – | – | – | – |
| See a submitted request | own, and others' in projects they belong to | yes | yes | all | all | all |
| Create, submit, resubmit own draft | yes | – | – | yes | yes | yes |
| Delete own draft (My requests → Drafts, confirmed twice) | yes | – | – | yes | yes | yes |
| Edit the brief | draft, awaiting approval, question, not approved | – | – | any open request | any open | any open |
| Change title, due date, priority | with the brief | – | – | open requests | open | open |
| Change the approver | before approval | – | – | – | yes | yes |
| Approve / decline | never own | while flagged | – | – | yes (not own) | yes (own only if *leads skip approval* is on) |
| Assign to self / to others | – | – | – | self | both | both |
| Start work | – | – | yes | if unassigned | yes | yes |
| Update estimate | – | – | yes | – | yes | yes |
| Send for review | – | – | yes | if unassigned | yes | yes |
| Request changes | yes | yes | – | – | – | – |
| Accept | yes | – | – | – | – | – |
| Mark delivered (if *mark delivered without acceptance* is on) | – | – | yes | – | yes | yes |
| Hold, resume | – | – | yes | – | yes | yes |
| Cancel | yes | – | – | – | yes | yes |
| Reopen | yes | – | yes | – | yes | yes |
| Ask a blocking question | – | while awaiting approval / with marketing | yes | yes | yes | yes |
| Internal notes | – | – | if marketing | yes | yes | yes |
| Add reference files / deliverables | reference | reference | – | both | both | both |
| Remove a file | own | own | own | own | any | any |
| Add other watchers | yes | – | – | yes | yes | yes |
| Ask for an update | while with the approver or marketing | – | – | – | – | – |
| See projects | own, and ones they were invited to | – | – | all | all | all |
| Put a request in a project | own open requests, projects they belong to | – | – | any open | any open | any open |
| Edit a project, invite and remove people | own | – | – | – | yes | yes |
| Leave a project | when invited | – | – | – | – | – |
| Profile: fill in what the directory doesn't have | own | – | – | own | own | own |
| Reports and export | – | – | – | own rows only | all | all |
| People: approver flag, manager, department, active | – | – | – | – | yes (deactivate requesters only) | yes (not owners) |
| People: change roles | – | – | – | – | – | yes (not own, not owners) |
| Request types: on/off, default assignee, needs approval | – | – | – | – | yes | yes |
| Process settings | – | – | – | – | see | change |

A deactivated person has none of these, except reading their own requests.

## Where the rules live

| Rule | File |
| --- | --- |
| Statuses, stages, roles, every action's from-statuses and who may take it, visibility, brief editing | `public/js/shared/workflow.js` (shared by browser and Worker) |
| Request types, fields, required answers, brief score, business days, default "needs approval"; the brief's steps (`FLOW_STEPS`), Home's cards (`FEATURED`), the intent search (`suggestTypes()`), department/vertical tags (`typesFor()`) | `public/js/shared/catalog.js` |
| The five-step tracker people see (`TRACKER`, `trackerOf()`) and each person's next action (`nextAction()`) | `public/js/shared/workflow.js` |
| "Suggest answers from this" (In your own words) (Workers AI binding `AI`, grounding checks, no-AI fallback) | `src/api/assist.ts` |
| Projects, members, who sees and files into them, "Your work" | `src/api/projects.ts`, `public/js/shared/workflow.js` |
| Requester profile (directory first), the snapshot at submit | `src/lib/profile.ts`, `src/api/me.ts` |
| Follow-ups ("Ask for an update"), quiet requests (`quietDays()`, `stale_days`) | `src/api/requests.ts`, `public/js/shared/workflow.js`, `src/cron.ts` |
| Action handlers, submit checks, routing after approval, watchers, list scopes | `src/api/requests.ts` |
| Comments, questions, blocking/unblocking, internal notes | `src/api/conversation.ts` |
| Files (reference vs deliverable, removal) | `src/api/files.ts` |
| People, roles, who may approve (`approverProblem()`), deactivation, type settings (per-type overrides in D1 `type_settings`) | `src/api/admin.ts`, `src/lib/users.ts`, `src/lib/requests.ts` (`effective()`) |
| Process settings: keys, labels, defaults (`PROCESS_SETTINGS`); stored values in D1 `settings` | `public/js/shared/workflow.js`, `src/api/admin.ts`, `src/lib/requests.ts` (`processConfig()`) |
| Notifications (bell, email, Slack) | `src/lib/notify.ts` |
| Reminders and their schedule | `src/cron.ts`, `wrangler.jsonc` `triggers.crons` |
| Reports | `src/api/reports.ts` |
| Database | `migrations/` (new numbered file per change) |

## Process settings

Process choices the owner can change without a code change: People & routing → **Process** (leads see them, admins
change them; every change is in the audit log). The owner approves changes to them. Defaults are how the portal
always worked, so nothing changed for users when they were introduced.

| Setting | Default | On | Off |
| --- | --- | --- | --- |
| Leads and admins skip approval on their own requests (`leads_skip_approval`) | On | Their requests go straight to the queue; an admin may approve their own | Their requests need someone else's approval, like everyone's |
| Mark delivered without the requester accepting (`complete_without_acceptance`) | On | The assignee or a lead can *Mark delivered* from In production or In review | Only the requester closes a request, by accepting (a lead can still cancel) |

A new process choice is one entry in `PROCESS_SETTINGS` (`public/js/shared/workflow.js`), read where the rule is
applied (`can()` or the action handler); the Process tab lists it automatically.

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

- **Leads and admins skip approval, and "Mark delivered" bypasses the requester**, by default: both are now process
  settings (above) for the owner to decide.
- **The approver picker shows everyone.** The shared Yondr people picker lists the whole directory; choosing someone
  who isn't an approver is refused with a message (in the form and by the Worker) rather than hidden.
- **No reminders for some waits.** Not approved and On hold have no reminders, so a declined request can stay open
  indefinitely; Question for requester can't be used while a request is In review.
- **"Request changes" only tells the assignee** (or leads), not the watchers.
- **Email depends on a setting.** With `EMAIL_ENABLED` off, every notification is in-app only.
- **Not connected to the Asset Library's requests**, which are a separate queue (see [Asset Library](asset-library.md)).
