# Feedback: process map

`feedback.overyondrdev.com` (widget on other sites, dashboard at `/admin`) · repo `Overyondrdev/yondr-feedback` ·
checked against `main` at `0f0bd6a` (3 Dec 2026). Staging twin: `staging-feedback.overyondrdev.com` (fictional data,
test page with the widget, emails in an Outbox, nothing sent to Ops; e2e tests in `e2e/`).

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

**Where the widget is embedded today:** the Dev Portal (`portal`), V1 (`v1`), V2 (`v2`), the Asset Library (`assets`; its asset review keeps comments here) and Marketing Requests
(`requests`). Each item records its **project**, and optionally an **asset** (one item inside it) and a **topic**.

## Asset review

Owner, 7 Dec 2026, on the pinned comments below: *"This interface isn't working. Users need to be able to click on a
specific area and leave feedback … I should see avatars on the asset … so that i'm not leaving the same feedback twice
and so I can agree or disagree … Feedback is specific to the asset … a world class asset feedback system."* **On
staging for the owner to try first.** A portal draws its own review on its assets (the Asset Library: asset-library
README "Asset review") and keeps the comments here, the master archive. This tool adds (yondr-feedback README "Asset
review"): avatars (initials and a stable colour; no emails), shapes (area, arrow, highlight), **Agree / Disagree**
(stored as votes, so *Most agreed* counts them), **@mentions** (the colleague can then see and reply to that thread,
and gets one email), authors resolving their own asset comments, placing a general comment, carrying a thread forward
to a later version, and an asset's **review state** (In review / Changes requested / Approved) with a digest (counts,
plus one Workers AI sentence; no names in the prompt). Then the owner's decisions (7 Dec 2026): **everyone sees
everyone's comments on a portal's assets** for now (setting `review_visibility_<portal>`, default `everyone`; `own` keeps
the rule below for the later hierarchy); asset comments are **handled by people** (assign; Open → In progress → Done;
Won't change with a reason; the code-oriented Implement / Later / Deny / Reject stay for site feedback); **only admins
and owners approve, only owners publish**: Publish (only when Approved) freezes the review and makes its comments
read-only history, and the portal publishes the asset (`src/workflow.js`). After the owner's second review (8 Dec 2026:
*"we need a system that scales and can work in multiple complex scenarios"*): **review rounds** (`src/rounds.js`: one
round per version, a due date, named reviewers with their own decision, optional "require these reviewers to approve",
the rounds history; `asset_reviews` stays the current state, existing reviews get round 1 when first read), a **daily
digest** email per person instead of one email per update, "due soon" reminders to reviewers who haven't decided, and
the assignee may reopen what they resolved and put In progress back to Open.

## Comments pinned to an asset

Owner's decision, 7 Dec 2026 ([10](../10-decisions-log.md)): "I want to see the feedback on the flyer itself. I want to see what part of the asset a comment was left on, who left it and what it is. It's important that we know the exact spot where something was left. We need to design the feedback tool to accommodate this type of feedback so it's easy for the responsible party to address it. Admins and owners see everyones feedback. Regular users see their own feedback and any followup questions that someone left to clarify. People see their feedback based on their login and the permissions that have been given per subdomain portal. Feedback can be store on a master admin page for archives, but the majority of interaction needs to be done on the asset itself."

- **Where**: any page can mark an image as commentable (`data-yfb-annotate="<asset id>"` plus page and version) and add
  a list (`data-yfb-comments`); the widget draws the pins, the composer and the threads (yondr-feedback README
  "Comments pinned to an asset"). First used by the Asset Library (flyer pages, photos, logos).
- **What is stored**: the item as usual (project, asset), plus its **anchor** (page, x and y from 0 to 1 of the image,
  an optional area, the asset version) and a short text ("Page 1, top-left (18%, 22%)"). Items without one are general
  comments (all items from before 7 Dec 2026).
- **Who sees what** (enforced by the API, `src/portals.js`):

| Person | Sees | Can |
| --- | --- | --- |
| Feedback admins and owners | everything (also in the dashboard) | everything they can today; owners decide (Implement, Later, Deny, Reject) on the pin's thread too |
| The portal's admins and owners (Asset Library: Brand admins, owners) | everyone's comments on that portal's assets | reply, ask a follow-up question, mark done / reopen |
| Everyone else | their own comments, with the replies and follow-up questions on them | reply / answer on their own; edit or withdraw while New (as today) |

  The feedback tool asks the portal **as the person**: a service binding to the portal's Worker, the portal's own role
  endpoint (Asset Library: `GET /api/ops/my-role`), **only the person's own session cookie**, no token; cached 60 s;
  if the portal can't be reached the answer is "own only".
- **Follow-up questions** are replies marked as a question; the author is emailed ("A question about your feedback
  #n", one email per item per hour, opt-out honoured) with a link that opens the asset at the pin
  (`?comment=<id>`), and sees "Question for you" on the asset.

## The process

1. **Send** (staff, in the widget). Type: bug, design, content, idea, question, praise or other. Priority: low,
   normal, high or critical. Status starts at **New**. Up to 6 screenshots.
2. **Report to Ops** (automatic, if `OPS_INGEST_TOKEN` is set): every new item, every change of **type or
   priority**, and every **close** (Done / Won't do), **reopen** or **delete** is sent to Ops (`/api/autofix/feedback`)
   with personal data removed. Closing or deleting stops a queued auto-fix (or tells the owners about one under way). An item created as, or raised to,
   **critical** also raises a `feedback_critical` alert in Ops. Ops decides what happens (see [Yondr Ops](yondr-ops.md)).
3. **While New**, the author can edit the message, title, type and priority, or withdraw it (deleted).
4. **Triage** (admins, dashboard): set status, priority, type, topic, assignee and tags; comment publicly or add
   internal notes. Statuses: **New → In review (`reviewing`) → Agreed → Planned → Done**, or **Won't do**. Any status
   can be set from any other; the server doesn't enforce an order.
5. **Author follows up** in the widget's *My feedback* tab: public comments and status changes show there, and the
   author is **emailed** about them (at most one email per item per hour; *Email me about my feedback*, on by default).
6. **Ops closes the loop**: when an automatic fix is verified, the item becomes **Done** with "Fixed automatically —
   live since <date>"; when it is reverted or rejected, it goes back to **In review** with a comment (an item marked
   Won't do keeps its status; internal note). Actor `yondr-ops`.
7. Admins can open an Ops issue from an item (in Ops, "From feedback item"). The dashboard links each item to its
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
  wd -.->|closed: cancel queued fix| ops
  ops -.->|fix verified| dn
  ops -.->|fix reverted or rejected| rv
```

(Admins can move an item between any two statuses; the chart shows the intended path.)

## Who is told, and what needs action

- **Ops** is told about new items and type/priority changes (server to server), and raises `feedback_critical` to
  its subscribers for critical items.
- **The author is emailed** (from feedback@overyondrdev.com, Resend) when someone else replies publicly or changes the
  status: at most one email per item per hour, nothing for their own changes, opt-out in *My feedback*. **Off until the
  owner sets `RESEND_API_KEY`** on the Worker; on staging, emails go to the Outbox.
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
| Comment / vote | own items (+1 on others' items when the setting below is on) | any | any |
| Pinned comments on a portal's assets: see everyone's, reply, ask a question, mark done / reopen | only if they are an admin or owner **of that portal** (asked from the portal, as them) | yes | yes |
| See others' feedback on the same page (names, no emails) | when *Staff can see everyone's feedback on a page* is on | yes | yes |
| Change settings | – | – (sees them) | yes |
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
| What Ops may change (`/api/ops/*`: verified → Done, reverted/rejected → In review) | `src/opsync.js` |
| Emails to authors (one per item per hour, opt-out) | `src/notify.js` |
| Settings (`page_visibility`), names for "On this page" | `src/settings.js`, `src/people.js` |
| Pinned comments: the anchor (`cleanAnchor`, `describeAnchor`), who sees everyone's per portal (`PORTALS`, `portalAccess`), the list and counts (`annotations`), portal admins' status changes (`PORTAL_STATUSES`) | `src/anchors.js`, `src/portals.js`, `src/api.js` |
| Asset review: avatars, reactions, mentions, carry forward, review state and digest | `src/review.js`, `src/api.js` (`react`, `reviews`) |
| Staging twin (test sign-in, reset, Outbox, test page) | `src/staging.js`, `e2e/` |
| Browser errors | `src/client-errors.js` |
| Who is admin | `src/auth.js` |
| CORS and CSRF | `src/http.js` |
| Status names on screen | `public/admin.js` (`STATUS`), `public/widget.js` |
| Where the widget is embedded | each site: V1 `src/worker/index.js` (`withWidget`), V2 `worker/index.js`, Marketing Requests `public/index.html`, Asset Library `public/index.html` (its review: `public/js/review.js`) |

## How to change this process

1. Statuses or edit rules: `STATUSES` and `updateFeedback` in `src/api.js`, plus `STATUS` in `public/admin.js` and
   the widget. Keep the API backwards compatible (open widgets update within 5 minutes; add fields, don't rename).
2. What reaches Ops: `opsCallsFor` / `opsPayload` in `src/ops.js` (a contract with yondr-ops; change both sides).
3. Tests: `test/` (`node --test`); run `npm run check`, `npm test`, `npm run deploy:dry`.
4. Staging first with end-to-end tests ([Runbooks](../09-runbooks.md#add-staging-and-end-to-end-tests-to-a-portal));
   update the README (it is the help for embedding teams) and this map in the same PR.

## Known gaps and friction

- **Staff only see their own feedback by default.** The owner setting *Staff can see everyone's feedback on a page*
  (off) adds the widget's *On this page* tab with +1; until it is on, duplicates are likely.
- **Admins are not emailed about new feedback**; it waits in the dashboard. Author emails need the Resend key.
- **The assignee is free text** with no notification; Ops issues have real assignment.
- **Pinned comments only on the Asset Library so far**: other portals can opt in (an attribute on the image, a role endpoint and a line in `PORTALS`); until then their items are page or asset feedback without a spot.
- **Admins can hard-delete** any item (screenshots, comments and votes go too; the activity log keeps a short excerpt).
