# 14 · Processes: one map per portal

**Read the map before you change how a portal works.** Each page describes the process as the code runs it today:
who uses the portal, the steps and statuses, who is told what, who may do what (the rules the server enforces, not
what the screen shows), where each rule lives in code, and the friction we have noticed. Start every process change
from here, then update the map in the same pull request as the code.

| Portal | Map | What the process is |
| --- | --- | --- |
| Marketing Requests (`requests.`) | [marketing-requests.md](marketing-requests.md) | Brief → manager approval → marketing queue → production → requester review → delivered |
| Ad Campaigns (`ads.`) | [ad-campaigns.md](ad-campaigns.md) | Campaign → ads uploaded or re-rendered → in review → approved or needs changes |
| Asset Library (`assets.`) | [asset-library.md](asset-library.md) | Draft → review → published → archived, plus "Can't find it?" requests |
| Yondr Tasks (`tasks.`, live since 11 Dec 2026) | [yondr-tasks.md](yondr-tasks.md) | Project → tasks on a board/list/calendar/timeline → done; Inbox alerts; recurring tasks |
| Christmas Card Request (`cards.`) | [christmas-cards.md](christmas-cards.md) | Staff add clients → address check → admins verify and export → close → digital card → retire |
| Website Review (`overyondrdev.com/website`) | [website-review.md](website-review.md) | Review V1 / V2 → feedback → triage → fix (by a person or auto-fix) → sign-off |
| Feedback (`feedback.`) | [feedback.md](feedback.md) | Widget → new → reviewing → agreed / planned → done or won't do; reports to Ops |
| Yondr Ops (`ops.`) | [yondr-ops.md](yondr-ops.md) | Checks → incidents and alerts → issues; auto-fix with owner approval; backups |

## How these maps were made, and how to keep them true

- Each map was written from the code on `main` of the portal's repository (the commit is at the top of each page), not
  from its README or the screens. Where the code was unclear, the map says so.
- **Permissions tables show server-side rules.** If a button is hidden in the browser but the API allows the action,
  the table shows what the API allows.
- **Change a process in this order:** read the map → change the rules where the map says they live → update the tests
  it names → try it on staging with the end-to-end tests
  ([Runbooks → add staging and end-to-end tests](../09-runbooks.md#add-staging-and-end-to-end-tests-to-a-portal)) →
  update the map, the portal's README and its in-app help in the same pull request.
- People are named by role, never by name or email address (this repository is public).
- The "Known gaps and friction" lists are observations, not decisions. Fixes are the owner's call; record them in the
  [Decisions log](../10-decisions-log.md) when made.

## Things every portal shares

- **Sign-in**: every request needs the Yondr Google sign-in (`@overyondr.com`), checked by the portal's own Worker
  ([Sign-in and access](../03-sign-in-and-access.md)). Roles below are on top of that.
- **Roles are per portal.** Each portal keeps its own role list in its own database. Owners come from the portal's
  `OWNER_EMAILS` secret (Marketing Requests, Ad Campaigns, Asset Library) or from a database row (Christmas cards,
  Feedback). The Feedback admin list is also the Yondr Ops admin list.
- **Person fields** use the shared directory picker ([People directory](../05-people-directory.md)).
- **Tour** (live since 13 Dec 2026): every portal has one short tour on the kit's `yondr-tour.js`, shown once per
  person and tracked by login (`tour_progress`, `GET`/`POST /api/tour`); the Tour button replays it. **A process change
  people should notice gets a tour step**: add it with `since: TOUR_VERSION + 1`, bump `TOUR_VERSION`, and mark it
  `major: false` unless it belongs in the full tour ([13 Tours](../13-design-system.md#tours)). Update the step text
  in the same PR when a step's screen or wording changes.
- **Feedback about a portal** reaches the team only where the feedback widget is embedded. Today that is the Dev Portal,
  V1, V2 and Marketing Requests (see [Feedback](feedback.md#known-gaps-and-friction)).
