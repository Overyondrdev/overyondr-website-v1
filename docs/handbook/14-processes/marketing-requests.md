# Marketing Requests: process map

`requests.overyondrdev.com` · repo `Overyondrdev/marketing-request-portal` · checked against `main` after the
approver, ownership and deactivation rules and the process settings (3 Dec 2026).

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

1. **Draft.** The requester picks a type and fills the brief. The draft is private to them. They can delete it (a hard
   delete, files included).
2. **Submit.** The server checks the brief's required answers, a title of 3+ characters, a due date that is not in the
   past, and an approver who is not the requester and may approve (flag, lead or admin; active). It scores the brief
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

## The marketing task framework

Owner, 28 Dec 2026. Shareable page: **https://requests.overyondrdev.com/process** (every request type, its owner, steps,
timeline and who is alerted, in the brand style of the education deck). One source: `public/js/shared/flows.js`.

- **Who's who** (31 Dec 2026): https://requests.overyondrdev.com/team, for anyone signed in. A reporting map of the whole
  company or one group (sales vertical or Inside Team department), each person's marketing approver on their box, a search
  that finds people on the map, and Sales / Inside Team lists. The approver shown is worked out by the same rule a new
  request follows, so the page can't disagree with what happens. Fix reporting lines in the Yondr Team Contact List.
- **Who's who, redesigned** (owner, 2 Jan 2027): the **Org chart** opens first (the CEO and President at the top, then
  one coloured card per leader reporting to the President with the whole team as a folding tree), **Find anyone** opens
  the chart at a person with their card (reporting line, direct reports, marketing approver or *Auto-approved*), and
  Departments, Sales and an A–Z Directory; a department filter everywhere. Test sign-ins are left out; people in the
  directory but not on the org chart are listed as *Not on the org chart yet*.
- **The Marketing team's requests are auto-approved** (owner, 2 Jan 2027): every member of the Marketing department has
  *No approval needed*.
- **The company org chart is in the system** (owner, 1 Jan 2027): the YONDR org chart (108 people, 5 levels) set each
  person's manager, title, org-chart department and reporting level (People & routing → *Import reporting lines*, columns
  *Org department* and *Level*). Who's who has a **Departments** tab: the whole company, one section per department
  with its headcount, who leads it and its reporting lines. Yondr Tasks reads the same lines (within 10 minutes).
  **Marketing approver rule**: where no approver had been decided, a person's approver is their department head (the
  department's leader reporting to the President; departments without one roll up to their leader's: Edu Sales and
  Partner Success → SVP Education, Entertainment Operations, Events and Tours & Talents → SVP Entertainment, Supply
  Chain → EVP Operations). Decided ones stay (the vertical heads approved by the VP of Brand; the Entertainment and
  Commercial vertical approvers). Department heads, the CEO and the President need no approval. Names are matched to
  the people directory exactly; people not in the directory are left out until they are.
- **Owner per type** (revised 30 Dec 2026): Product Marketing (decks, one-pagers, sales kits, proposals, case studies,
  research, **social posts**, **sponsorships**), Growth Marketing (ads, email, **landing pages**, **social campaigns**,
  blog, webinars), Brand Marketing (the website, **events**, copy, design, print and signage, brand files, swag, video,
  photo, trade show kits, press, PR, internal comms). The brief decides where one type splits (*What kind of event?*,
  *A post, or a campaign?*). The request type *Website page or update* is now *Landing page*. Each discipline keeps its
  own steps whoever owns the request. *Something else*: a lead triages it.
- **Steps**: each type's steps go to the team best placed (message from Product before making; Brand checks everything
  external; Growth sets up, tracks and reports anything that goes to a channel). Optional steps follow the brief's answers.
- **Printing** (revised 30 Dec 2026): nothing is printed or ordered through the portal; marketing designs to the print
  specs, supplies the print-ready files and recommends a vendor for every printed piece (31 Dec 2026). **Most printing**: the requester orders it. **Trade show and large presentation
  pieces** (booths, backdrops, banners, pull-ups, large signs): marketing is accountable, not responsible: in the loop,
  with a say, and Brand approves the printer's proof before anything is printed. **Merchandise**: marketing is accountable
  and responsible: Brand chooses, proofs, orders and ships it. The brief asks about printing only where it shapes the design.
- **Working days**: Monday to Friday, except the US federal holidays (as observed) and 25 December to 1 January
  (`public/js/shared/holidays.js`; Yondr Tasks keeps a copy for its late-step alerts).
- **Who and when**: People & routing → Process → *Marketing teams*: a lead per team. A team's steps go to the people who
  report to its lead (the reporting lines in People) and anyone added by hand; the lead oversees, is a member of each of
  the team's projects in Yondr Tasks to take or hand off a step, and is assigned steps only when the team has nobody else
  (owner, 28 Dec 2026: "it depends on the task and the lead can decide"); hours a day.
  At approval each team's steps go to its member with the most free time and are booked into that person's free hours
  (`public/js/shared/schedule.js`); the brief shows the earliest date the team can deliver now. If the plan ends after the
  requested date, the owner and the team lead are told.
- **Yondr Tasks**: the project is the request's steps (assigned, dated, each waiting for the one before), not a template.
  Finishing a step tells the next person (bell); a step a day late tells its person and the owner; 3 working days late,
  its team's lead.
- **First version**: steps, days and hours are for the marketing team to tune (flows.js).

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
| Request types, fields, required answers, brief score, business days, default "needs approval" | `public/js/shared/catalog.js` |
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
