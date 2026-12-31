# Yondr Tasks: process map

`tasks.overyondrdev.com` (**live since 11 Dec 2026**; staging twin: `staging-tasks.overyondrdev.com`) · repo
`Overyondrdev/tasks-portal` · written from the phase-1 code ([tasks-portal #1](https://github.com/Overyondrdev/tasks-portal/pull/1),
10 Dec 2026). Product spec: `docs/SPEC.md` in that repository.

## Purpose and who uses it

The marketing team plans projects and runs its day: tasks on a board, a list, a calendar or a timeline; My Tasks as
everyone's home; an Inbox that only says what needs you.

**Roles** (enforced in the Worker, `src/access.js`):

| Layer | Role | Can |
| --- | --- | --- |
| App (`roles` table, `OWNER_EMAILS`, Yondr Ops) | Owner | Everything in every workspace; app roles |
| | Admin | Create workspaces; manage any workspace's members |
| Workspace | Owner / Admin | Manage members and settings; manage every project in it, private ones too. Only owners make owners; the last owner stays |
| | Member | Edit every non-private project; create projects |
| | Guest | Only the projects they are added to |
| Project | Admin | Manage: settings, members, archive, trash, save as template |
| | Member | Edit: create, change, move, complete and trash tasks, sections, checklists, files |
| | Viewer | Read, comment, react, follow |

Anyone signed in may start a workspace. Someone who can't see a project gets 404, never 403. A personal list ("My own
tasks") is its owner's alone. An assignee or collaborator must be able to see the project.

## The process

1. A workspace owner adds people (shared people picker), or a project admin adds a guest to one project.
2. Someone creates a project, blank or from a template (Campaign launch, Event, Content calendar, or a saved one); its
   tasks get dates from the start date.
3. Tasks move through **To do → Doing → Review → Done** (Done = completed; completing a repeating task creates the next
   one once). Board columns are statuses or sections. "Waits for" links tasks; finishing the last one a task waits for
   tells its assignee.
4. People talk on the task: comments, @mentions, reactions. Commenting or being mentioned makes you a collaborator.
5. Nothing is deleted: tasks and projects go to the workspace trash and can be restored; projects can be archived.

## Hand off the baton, ask for help (31 Dec 2026)

The owner's rule: people get what they need and work with who they want, but nobody mandates work for people who
aren't under them.

- **Your own work** is yours: My board is private; plan, date and track it as you like.
- **People under you** (direct and indirect reports, from the reporting lines Marketing Requests keeps; the Who's who
  page shows the same) get work straight away. They can't decline it.
- **Everyone else is asked for help**: picking them as the assignee sends a request. They say yes, **pass it on** to
  someone better placed, or say no with a reason. Nothing is theirs until they say yes.
- **Dates come from workload, never from people** (the owner: "If something isn't going to make the deadline then the
  system should have found that first"). You say how big it is and when it's needed; Tasks shows when the person can
  really finish (their open work, capacity, working days and holidays) and who has room if they can't. Accepted work is
  due on that date. Nobody suggests dates or changes them on someone else's work. A daily workload check flags work
  that will miss its date to the person's manager before it's late.
- **The expert sizes the work** (a platform rule; handbook 08 "Product rules for every portal"): only the person doing a
  task, or their manager adjusting it, says how big it is. Asking for help or handing work over never carries a size:
  you say when it's needed and see when they can start; they size it when they take it, and its date follows. The plate
  shows the person and their managers how long their work really takes by size, so managers can adjust.
- **What's on someone's plate** (Workload, Hand-offs, and the check before work goes to anyone): their open work in the
  order they'll do it, when each will really be done, and why each date matters (goes live, the Marketing Request and
  who it's for, what waits on it, priority). Their manager and each project's owners can change those dates. The owner:
  "allowing people to see the summary of what's on that person's plate is a better way to show the workload" (a small
  team: understanding beats routing, so Tasks no longer suggests who else has room).
- **Hand-offs** (sidebar, `/handoffs`): Asked of me, I asked, and **My team** for managers, who can answer for the people
  under them.
- **Ask for help on a board card** turns it into an **open workflow** its owner runs (they can make the people they
  invite admins). Anyone in the workspace can join without asking; the owner can remove people.
- **Projects from Marketing Requests** are managed by the lead of the request type's owning team, who can make other
  marketing people admins. Their steps are still assigned automatically: the approved request is the go-ahead.
- Scope: the marketing department for now (the owner: "we will expand once we have it working perfectly"). Out of
  office comes later.

## Who is told what

The Inbox is the only alert channel; one unread row per person and task; never about your own actions.

| Event | Who | Email |
| --- | --- | --- |
| Assigned | The new assignee | If unread after 10 minutes, outside quiet hours |
| @mentioned | People mentioned who can see the task | Same |
| Reply | Collaborators | No |
| Due today/tomorrow, overdue | The assignee, once per task and date | No (daily digest, opt-in) |
| Can start (unblocked) | The assignee | No |
| Done | The person who created the task and gave it to someone else | No |

## Where the rules live

`src/access.js` (levels), `src/tasks.js` (tasks, recurrence, ordering), `src/projects.js` (workspaces, projects,
members, templates, trash), `src/inbox.js` and `src/prefs.js` (alerts), `src/jobs.js` (due alerts, delayed email,
digest). Tests: `test/api.test.js`, `test/pure.test.js`; end to end: `e2e/`.

## Known gaps and friction

- Live since 11 Dec 2026 (production: features only; the first owner's visit creates the "Marketing" workspace and
  points Marketing Requests at it, `src/firstrun.js`). Email stays off until `RESEND_API_KEY` is set (alerts go to the
  in-app Inbox); Slack and calendar links stay off until IT connects them.
- Phase 2 and the integrations (merged at launch) added desktop notifications with the app closed (Web Push), custom
  fields, moving tasks between projects, and Marketing Requests → projects over the `RequestsLink` binding.
- No per-project statuses.
