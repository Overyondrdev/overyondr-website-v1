# 07 · Auto-fix

Auto-fix lets Yondr Ops fix **objective bugs** reported through the feedback tool automatically: a Claude agent
writes the fix, it goes through a pull request with every check, **waits for the owner's approval in Ops**, deploys,
is verified, and is **reverted automatically** if anything breaks. **It is off until the owner switches it on** (Ops → Settings).
Since 4 Dec 2026 an **owner** can also send **any** feedback item to the same builder with **Implement** in the feedback
dashboard (see [Owner decisions](#owner-decisions-implement-deny-later-reject)), and every item gets a
[**Still valid?**](#still-valid) check.

## The owner's rules

- **Only bugs.** Ideas, questions and praise never auto-fix.
- **Only objective bugs**: verifiable problems such as errors, broken links, a form that fails, broken layout at
  375 px, text that differs from its source, or sign-in failures.
- **Subjective issues never auto-fix**, even when marked critical: looks, wording, tone, preference. They go to a
  person. **Unsure counts as subjective.**
- **Objective critical bugs** are fixed immediately; other objective bugs are queued (at most 3 an hour).
- **The owner approves every fix before it goes live** (2 Dec 2026), in Ops, not in GitHub. Ordinary pull requests
  need no approval.
- **Every step is logged** (Ops → Auto-fixes) and every fix has a **Revert** button.
- **You're told:** `autofix_started`, `autofix_awaiting_approval` (owners; reminder every 24 h), `autofix_merged`,
  `autofix_failed` and `autofix_reverted` alerts, plus the daily report.

## How a fix happens

1. Someone reports a bug with the feedback widget.
2. The feedback tool sends it to Ops. Ops **triages**: type, which project and repository, and objective or subjective
   (Workers AI classifier; admins can override with *Mark objective* / *Mark subjective*).
3. For an objective bug, Ops opens a GitHub issue labelled `autofix` in the right repository (website V1 and V2; each
   portal once its workflow is merged, see [Which repositories](#which-repositories-have-the-builder); until then, and
   always for Ops, a person fixes it).
4. The `autofix.yml` workflow runs Claude, which may **only edit files and run the build**. A separate step checks the
   change mechanically:
   - **no sign-in code, Worker routing, Wrangler config, CI, migrations, dependencies, `_headers` or `_redirects`**;
   - **at most 10 files and 200 lines**.

   If it passes, the step opens the PR. `autofix-guard.yml` checks again and tells Ops the fix is **waiting for
   approval**. It never turns on auto-merge itself.
5. **The owner approves it in Ops.** Owners get an `autofix_awaiting_approval` alert (critical bugs straight away, the
   others outside quiet hours; a reminder every 24 hours) and the Overview says "1 fix waiting for your approval".
   Ops → Auto-fixes → the fix shows the bug as reported (text, page, screenshots, feedback item), the change (files,
   +/- lines, a link to the PR's Files tab), the checks and the page:
   - **Approve and publish** (owners only, confirmed, audited): Ops turns on auto-merge for exactly the commit shown;
     GitHub merges once the required checks pass.
   - **Reject** (owners only, confirmed, audited): Ops closes the PR with a short note; the bug goes to a person (an
     Ops issue).
   A waiting fix is never timed out or reverted. A new push to it needs a new approval.
6. After the merge, Ops watches the deploy and the site checks **for 15 minutes**. Failure → automatic revert PR.
   Otherwise → *verified*.
7. **The feedback item follows** (Dec 2026): *verified* → the item becomes **Done** with an automatic comment
   "Fixed automatically — live since <date>"; *reverted* or *rejected* → back to **In review** with a comment. Ops does
   this through the feedback tool's own API (never its database), once per event; the author gets the usual email.

**When the feedback is closed first.** If an admin marks the item **Won't do** or **Done**, or deletes it, while a fix
is still queued, Ops **cancels** it (nothing had started). If the fix is already under way (issue open, PR open,
waiting for approval), Ops **only marks it** and tells the owners (`autofix_feedback_closed`): nothing is merged,
closed or reverted automatically; the owner rejects it, and approving it anyway needs an extra confirmation. Reopening
the item triages a cancelled fix again.

Only the ops GitHub account (org variable `AUTOFIX_ACTORS`) can start a fix. A dedicated robot account
(`yondr-ops-bot`) is planned, so it isn't tied to a person.

## Owner decisions: Implement, Deny, Later, Reject

> "as an owner I need the ability to have the system implement feedback from the feedback widget, deny feedback, leave
> it for later, and reject feedback. The implementation needs to be seamless. If the feedback is ambiguous then the owner
> should be prompted with questions t make it perfect." (owner, 4 Dec 2026)

Owners see four buttons on every feedback item waiting for a decision, in the Inbox and on the item: **Implement**,
**Later**, **Deny**, **Reject**. Admins and staff don't (the feedback tool refuses them too).

| Button | The item becomes | The author |
| --- | --- | --- |
| **Implement** | Implementing → Done when it's live | hears when it's live |
| **Deny** ("we won't do this") | Denied, with an optional reason they can read | a kind email |
| **Later** | parked, out of the active queue; optional *remind me on* date (Ops reminds the owners that day) | nothing |
| **Reject** (duplicate, spam, not an issue, can't reproduce, other) | Rejected | a kind reply for the reason |

Automatic triage is unchanged: **on its own, Ops still only ever fixes objective bugs.** Only an owner's explicit
Implement sends other items (design, copy, ideas) to the builder, with the same guardrails, budget and approval.

```text
Owner clicks Implement on the item (feedback dashboard)
  │
  ├─ Still valid? (below) ─ already fixed ──► Already fixed, nothing is built
  │                        └ page changed ──► "Implement anyway?"
  ├─ Ambiguity check (Workers AI in Ops): unclear ──► 1–4 short questions on the item, multiple choice + own words,
  │                                                    "What I'd build" to confirm. No issue yet. Owner answers → again
  ├─ Needs sign-in / Worker / config / CI / dependencies, or the repository has no builder
  │      ──► "This needs a change the automatic builder can't make. Send it to the team instead?" → a normal issue
  ├─ Builder switched off ──► said plainly    Budget paused ──► queued until an owner approves more spend
  ▼
GitHub issue with the owner's brief (no names, no emails) + label autofix → the repository's builder → pull request
  → guard → Ops: "ready for your approval" (alert with the change summary and a link to the change)
  → owner: Approve and publish / Reject in Ops (unchanged: nothing goes live without it)
  → merged, deployed, verified (or reverted) → the feedback item is Done, the author is told
```

On the item the owner sees live progress: **Queued → Building → Ready for your approval → Publishing → Live**, with
**Review and approve in Ops** at the approval step and the cost estimate (about $2 a run, and this month's spend). A
build that fails goes back to **Planned** for a person.

![Implement: the questions on the item](images/feedback-implement-questions.png)
![Implement: ready for your approval](images/feedback-implement-progress.png)

### Which repositories have the builder

The owner approved the builder for the portals too (4 Dec 2026). Each repository's workflow change goes through the
owner (`.github/` is owner-reviewed), and **Ops only uses a builder once its workflow is merged** (it checks `main` once
an hour); until then the item gets "Send it to the team instead?" and a normal issue.

| Repository | Builder | It runs | After the merge | It may never change (besides workflows, dependencies, Wrangler, scripts, migrations/schema, staging, e2e tests) |
| --- | --- | --- | --- | --- |
| Website V1 + Dev Portal | yes | build, link check | Workers Builds | `auth/`, the Worker, `_headers`/`_redirects`, Squarespace CSS |
| Website V2 | yes | build, link check, Prettier | Workers Builds | the Worker (`worker/`) |
| Ad Campaigns (`digital-ads-portal`) | once its workflow PR is merged | check, tests, bundle | Workers Builds | sign-in, roles, seed data |
| Asset Library (`asset-library`) | once merged | check, tests, bundle | **someone runs `npm run deploy`**; Ops reminds the owners | sign-in, routing, CSP, CSRF, file sandbox, Images cost cap |
| Christmas cards (`christmass-cards`) | once merged | verify | Workers Builds | sign-in and its public pages, the address template |
| Marketing Requests (`marketing-request-portal`) | once merged | check (types, Prettier, tests, bundle) | the Worker's next deployment | sign-in, route gate, CSRF, permissions and roles |
| Feedback tool (`yondr-feedback`) | once merged | check, tests, bundle | **someone runs `npm run deploy`**; Ops reminds the owners | sign-in, CORS/CSRF, everything that talks to Ops or carries owner decisions, error redaction |
| Yondr Ops | **never** | — | — | a builder must not change the system that watches and approves it |

For the portals, **staging first** still holds: Approve and publish asks the owner to confirm they tried the fix's
branch on the portal's staging twin (`npm run deploy:staging` on `autofix/ops-<id>`). Ops verifies against each
portal's sign-in and database checks; for portals deployed by hand it waits for the deployment (alert
`autofix_deploy_needed`) and never marks a fix live before it. Each portal needs the org secrets `OPS_INGEST_TOKEN`,
`ANTHROPIC_API_KEY`, `AUTOFIX_PR_TOKEN` and the variable `AUTOFIX_ACTORS`; without them its workflow does nothing.
Non-bug requests need the owner-request marker in the workflow (the portals have it from the start; V1 and V2 get it
with their workflow update).

## Still valid?

> "the tool needs to check that the feedback is still valid. Sometimes people will leave feedback and it might have been
> implemented or changed before the feedback can be implemented. A Check needs to happen so we can know if it's still
> valid or not. If it's clearly been fixed then the feedback listing needs to not be valid for review any longer"
> (owner, 4 Dec 2026)

- **When:** before every Implement, on demand (**Check again** on the item), and daily in Ops for open items whose
  repository changed since they were left (at most 8 a day).
- **How:** Ops reads the repository's history since the feedback was left (commits touching that page), the page's
  current source (the sites need sign-in, so the source in GitHub stands in for the live page; never anyone's session),
  fixes that went live for the same item and other Done feedback on the same page. Workers AI reads the evidence;
  personal details are removed first.
- **Result:** **Fixed** (clear evidence, e.g. "the heading now reads X; changed in #12 on 28 Nov"), **Changed** (the page
  changed; the owner decides), **Still valid** or **Can't tell**, with the evidence and the time it was checked.
- **Conservative:** only a clear Fixed moves an item out of review, to **Already fixed** (never deleted; its own filter;
  **Reopen** if the check was wrong). The author gets "This was already fixed. Thanks!". A waiting automatic fix for it is
  cancelled (nothing is done on GitHub). Changed and Can't tell stay in review, flagged.

## Spending limits

Auto-fix uses a pay-per-use Claude API key.
- **Budget: $50 a month.** Owners are warned at **50 %** and **70 %**, and **ahead of time** if the forecast is over
  budget.
- **At 90 % ($45) it pauses.** Nothing new starts until an owner **approves** more in Ops (Auto-fixes → Spend), or the
  month ends.
- **Backstop:** the Claude Console workspace has a hard spend limit of **$60**.
- Budget alerts always reach owners and ignore quiet hours.

## Privacy: public issues, private people

The repositories are public, so auto-fix issues and PRs are public too. The owner accepted this **on the condition that
personal details stay private**:
- **Sent:** the bug's text, the page and asset, and the type and priority.
- **Removed first, twice** (in Feedback and again in Ops): emails, phone numbers, street addresses and postcodes,
  secrets in URLs and tokens.
- **Never sent:** who reported it, assignees, voters, commenters, any name, or the screenshots themselves. For an
  owner's Implement, the owner's answers are redacted too, and the issue says "an owner", never who.
- The widget warns people reporting a bug not to include personal or confidential details.

## Switching it on (owner)

Prerequisites:
- the robot account and its tokens (`GITHUB_TOKEN` on Ops, `AUTOFIX_PR_TOKEN` org secret);
- `ANTHROPIC_API_KEY` (org secret);
- `OPS_INGEST_TOKEN`;
- the `AUTOFIX_ACTORS` variable;
- labels, *Allow auto-merge*, **build** as a required check on `main`, and **0 required approvals** (the owner approves
  fixes in Ops instead).

Then:
1. Ops → Settings → **Auto-fix engine → on**.
2. Run one harmless test bug end to end (the hub session sets it up).
3. Watch Ops → Auto-fixes.

To stop it: switch it off (nothing new starts), or delete `AUTOFIX_ACTORS` (no workflow runs at all).

Full flow, setup and security model: `yondr-ops` README "Auto-fix"; owner rules: `docs/OPERATIONS.md` §6.3.
