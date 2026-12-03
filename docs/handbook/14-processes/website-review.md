# Website Review: process map

`overyondrdev.com/website` (V1 at `v1.overyondrdev.com`, V2 at `v2.overyondrdev.com`) · repos
`Overyondrdev/overyondr-website-v1` (portal, V1) and `Overyondrdev/overyondr-website-v2` (V2) · checked against `main`
at `68e77e9` (V1) and `d57b057` (V2), 3 Dec 2026.

## Purpose and who uses it

The Yondr team reviews the two versions of the website before the overyondr.com cutover and leaves feedback on any
page:

- **V1**: today's overyondr.com, rebuilt off Squarespace page for page. Visitors must see exactly what they saw on
  Squarespace; V1 changes only to fix bugs.
- **V2**: the redesign (work in progress) that will become overyondr.com.

**Who** (no portal-specific roles; the website itself has none):

| Who | Does |
| --- | --- |
| Yondr staff (anyone signed in) | Open V1 or V2, use the preview toolbar and tour, send feedback |
| Feedback admins | Triage feedback in the Feedback dashboard ([Feedback](feedback.md)) |
| Owner | Approves each auto-fix; signs off the cutover |
| Website Claude sessions / developers | Fix bugs and build V2 through pull requests (merge when ready, see [How we work](../08-how-we-work.md)) |

## The process

1. **Choose a version** at `overyondrdev.com/website` (V1 or V2; the page remembers the last one opened).
2. **Review.** Every page on V1 and V2 carries the feedback widget with the **website toolbar and tour**
   (`data-toolbar="website"`). The Dev Portal pages carry it too (project `portal`; no toolbar on the home page).
3. **Give feedback**: type (bug, idea, question…), priority, message, screenshot or "point at it". It is stored in the
   Feedback tool with project `v1`, `v2` or `portal`, the page path and the section.
4. **Triage** (Feedback admins): status New → In review → Agreed → Planned → Done / Won't do.
5. **Bugs go to Ops automatically** ([Yondr Ops](yondr-ops.md)): objective bugs on V1, the portal or V2 can be fixed by
   auto-fix (both repositories have the workflows), **after the owner approves each fix**; everything else waits for a
   person.
6. **Fix by a person**: a session or developer changes the right repository (V1: only bug fixes, said in the PR; V2:
   design and content work), PR, the **build** check, squash-merge. Workers Builds deploys in about a minute.
7. **Close the loop**: an admin sets the feedback item to Done (nothing does this automatically).
8. **Cutover** (owner sign-off only): overyondr.com moves from Squarespace. No overyondr.com routes are added before that.

```mermaid
flowchart LR
  pick[Choose V1 or V2] --> rev[Review pages with toolbar]
  rev --> fb[Give feedback: widget]
  fb --> fbt[Feedback tool: New]
  fbt -->|admin triage| st[In review / Agreed / Planned]
  fbt -.->|bug| ops{Ops triage}
  ops -->|objective, V1/portal/V2| af[Auto-fix PR]
  af -->|owner approves| live[Merged and verified]
  ops -->|subjective or unsure| person[A person fixes: PR, build check, merge]
  st --> person
  person --> live
  live -->|admin| done([Done])
  st -->|admin| wd([Won't do])
  live -.->|owner sign-off| cut([overyondr.com cutover])
```

## Who is told, and what needs action

- Nobody is emailed when feedback is sent; admins see it in the Feedback dashboard. Critical items raise
  `feedback_critical` in Ops.
- The person who gave feedback sees replies and status changes under *My feedback* in the widget.
- Auto-fix alerts (`autofix_awaiting_approval` to owners, `autofix_merged` / `failed` / `reverted`) come from Ops.
- Merges and deploys are watched by Ops (`deploy_failed`, `deploy_regression`, site checks).

## Permissions (enforced server-side)

| Action | Staff | Feedback admin | Owner |
| --- | --- | --- | --- |
| Open the portal, V1 and V2 (any page) | yes | yes | yes |
| Send feedback; see and edit own while New | yes | yes | yes |
| Triage any feedback | – | yes | yes |
| Approve an auto-fix | – | – | yes |
| Change the website | through a pull request (repository access) | | |
| Cutover to overyondr.com | – | – | sign-off required |

Every page needs the Yondr sign-in (the V1 and V2 Workers check the session on every request, static files included).

## Where the rules live

| Rule | File |
| --- | --- |
| Portal home and the V1/V2 choice | `src/pages/portal.astro`, `src/pages/portal-website.astro` (this repo) |
| Host routing, widget injection (`withWidget`, projects `portal`/`v1`), never on overyondr.com | `src/worker/index.js` (this repo) |
| V2 widget (project `v2`) and sign-in | `worker/index.js` in overyondr-website-v2 |
| Feedback statuses and rules | yondr-feedback `src/api.js` ([Feedback](feedback.md)) |
| Project → repository for auto-fix, which repos have workflows | yondr-ops `src/checks.js` (`PROJECT_REPOS`, `AUTOFIX_TARGETS`) |
| Auto-fix workflows and forbidden paths | `.github/workflows/autofix*.yml` in each website repo |
| The V1 "bugs only" rule and the cutover rule | `CLAUDE.md` in each repo, [How we work](../08-how-we-work.md) |

## How to change this process

1. The review page: `src/pages/portal-website.astro`; widget options per host: `withWidget` in `src/worker/index.js`
   (and V2's `worker/index.js`). Feedback statuses: the Feedback tool. Auto-fix routing: yondr-ops.
2. Checks: `npm run build` and `npm run check:links` in each website repo (CI runs the **build** check).
3. Staging first with end-to-end tests ([Runbooks](../09-runbooks.md#add-staging-and-end-to-end-tests-to-a-portal)), then
   update the handbook ([Portals guide](../04-portals-guide.md), this map) in the same PR.

## Known gaps and friction

- **No sign-off step in any tool.** The cutover needs the owner's sign-off, but nothing records review progress per
  page or version, or what "ready" means.
- **Feedback isn't closed automatically** when its fix is merged; admins update the item by hand.
- **Reviewers can't see each other's feedback**, so the same issue can be reported many times.
- **V1 accepts only bug fixes**, so design feedback on V1 can only be *Won't do* or carried over to V2 by hand.
- **Auto-fix still waits for an owner** for every website fix, even an objective one.
