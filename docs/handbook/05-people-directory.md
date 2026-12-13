# 05 · People directory and autofill

**Rule (owner, 27 Nov 2026): every field where someone enters a Yondr person, now and in future, autofills from the
company directory.** That covers assignees, approvers, watchers, owners, reviewers, reps, admins, users and alert
recipients. Typing shows only the few relevant people, never a long dropdown.

![The people picker: type a few letters, pick a person](images/people-picker.png)

## What people see

- Type one or two letters of a first name, last name or email: **up to 6 matches**, each with initials, **name, job
  title and team** ("Name · Title · Team"). No city or phone.
- Some fields only suggest people from one team (e.g. a Design reviewer field only shows the Design team).
- ↓/↑ and Enter (or click/tap) to pick; Esc closes. The field fills with the person's email (or name, where the field
  wants a name). Forms with a separate Name field fill it too.
- An empty field shows **your 5 most recent picks**.
- Accents don't matter ("jose" finds "José"). It works inside pop-up dialogs, on phones and with screen readers
  (ARIA combobox).
- Fields that may hold outside addresses (e.g. an alert recipient added by an owner) still accept any typed email.

## Where the data comes from

The **Yondr Team Contact List** Google Sheet (in the owner's Drive) is the source. It's updated by people as the team
changes. The platform copies it automatically:

| Step | What happens |
| --- | --- |
| 1. Read | **4 times a day.** **Today** (owner decision, 28 Nov 2026): a scheduled Claude task reads only the name, email and title columns through the **owner's Google Sheets connection** and loads them with the same rules. **Next** (owner approved, 2 Dec 2026): a read-only Google service account (`yondr-directory-reader`) lets the sign-in Worker read the sheet itself, without depending on a chat session or the owner's connection. It takes over by itself as soon as its key is added ([Setup](#setup-the-service-account-owner-browser-only)). Ops shows which source fed the directory last. |
| 2. Keep only what's needed | First name, last name, @overyondr.com email, title, and **team** and **manager** (an @overyondr.com email) when the sheet has those columns. **Phone numbers and locations never leave the sheet.** |
| 3. Check | Rows without a valid @overyondr.com email are skipped and listed by row number. If an update would remove **more than 20 %** of people at once, it is **not applied** (a filter or sorting slip can't wipe the directory). |
| 4. Store | KV `yondr-directory`. People removed from the sheet become *inactive*: no longer suggested, but old records still show their name. |
| 5. Serve | `auth.overyondrdev.com/api/people` and `/api/people/teams` (signed-in staff only) and the shared picker script `auth.overyondrdev.com/people-picker.js`. Also each person's **Google profile photo**, kept at sign-in ([Profile photos](#profile-photos-avatars)). |
| 6. Watch | Ops checks hourly: last good update, failures, held-back updates. Overview shows "People directory: N people (M with a team), updated X ago". The daily digest lists who joined and who left. |

If a sync is missed, the next use of the picker after 7 hours triggers a catch-up in the background.

### Keeping the sheet healthy

- One row per person; **First**, **Last Name**, **E-Mail** (an @overyondr.com address) and **Title** columns. Column
  order doesn't matter; renaming those headers slightly is tolerated, removing them is not.
- Optional: a **Team** column (header `Team` or `Department`, any case) and a **Manager E-Mail** column (header
  `Manager` or `Manager E-Mail`; the manager's @overyondr.com address). Spell each team the same way on every row
  ("Marketing", not "Mktg"); capitals don't matter. Without these columns everything works as before.
  **Marketing Requests reads the Team column as a person's department and vertical** (13 Dec 2026): use a name from
  its Department list (Sales, Account Relations, Partnerships, Customer Success, Operations, Product, Policy &
  Government Affairs, People, Finance, Executive, Marketing, Other) or a vertical (Education, Entertainment, Commercial,
  Special Events); other names it knows (e.g. "Partner Success", "Tours & Talent") are listed in its People & routing →
  *Vertical and department rules*. Until the column exists (it doesn't yet, Dec 2026), the job title and reporting line
  are used.
- Removing someone from the sheet removes them from suggestions at the next sync.
- Changes appear within about 6 hours. Need it sooner? Ask the hub session to run a sync.

## Adding the picker to a field (developers and agents)

1. Load the script once per page: `<script src="https://auth.overyondrdev.com/people-picker.js" defer></script>`.
2. Mark the field: `<input type="email" data-people>`. Options: `data-people-fill="name"`, `data-people-external`.
3. CSP: allow `https://auth.overyondrdev.com` in `script-src` and `connect-src`.
4. Listen for `people:select` (`detail = { name, email, title, team, manager }`) to fill a Name field or add the
   person at once.
5. To limit a field to a team: `data-people-team="Design"` (several: `"Design, Marketing"`; capitals don't matter).
   Until the sheet has a Team column the filter is ignored and everyone is suggested. Keep checking on the server
   where the rule matters.
6. Keep server-side validation. Never add `<datalist>`s or custom staff dropdowns for people.

Not for: client/customer fields (e.g. Christmas card recipients) and someone's own profile name.
Full reference: `docs/PLATFORM.md` §8 and `auth/README.md` "People directory".

## Profile photos (avatars)

**Owner, 11 Dec 2026:** show people's Google profile photos wherever people appear, "so that when we see who is in the
loop we can easily recognize them". When someone signs in, the sign-in Worker keeps the photo of their Yondr Google
account (verified Yondr accounts only; it never changes the session or who can sign in) and refreshes it at later
sign-ins. Portals read the photos from `auth.overyondrdev.com/api/people/photos` (signed in only) and show them in
place of the initials. Until someone signs in again after the change, or if they have no photo, their initials in a
coloured circle show instead. The sheet has no photo column and nobody uploads photos.

**Marketing Requests** shows them first (requester, approver, assignee and manager chips, who's in the loop,
comments and history, queue cards, My account, People & routing, the role bar). Another portal adds them in three
steps: `docs/PLATFORM.md` §8 "Profile photos".

## Teams, managers and approvers

So that rules can say "the Design team" instead of naming people, the directory carries each person's **team** (and
optionally their **manager**) from the sheet. `GET auth.overyondrdev.com/api/people/teams` lists the teams with member
counts; `/api/people` and `/api/people/lookup` include `team` and `manager` per person (`""` until set).

### Adding the Team column (owner, once)

1. In the **Yondr Team Contact List**, add a column at the right with the header **`Team`** (optionally another,
   **`Manager E-Mail`**). Don't touch the other columns.
2. Fill it in. To start from a suggestion, the hub session can derive one from job titles (a two-column CSV,
   `E-Mail,Suggested Team`; it is never committed, because it holds names). Import that CSV as a new tab (*File →
   Import → Upload → Insert new sheet(s)*), then in the first Team cell use
   `=IFERROR(VLOOKUP(<E-Mail cell>,'suggested-teams'!A:B,2,FALSE),"")`, fill it down, check and correct the result,
   then *Copy → Paste special → Values only* and delete the helper tab.
3. Within about 6 hours (or ask the hub session for a sync), the picker shows the team and Ops Overview shows how
   many people have one.

Later, the org chart in **ChartHop** (the Yondr org chart) can feed these columns: its CSV export has name, email,
title, department and manager, so *department* → `Team` and *manager's email* → `Manager E-Mail`.

### Approvers and routing rules

**Today the owner is the approver for every portal.** Later each portal may have several approvers, named by team or
by person:

| Portal | Approvers today | Later |
| --- | --- | --- |
| Website Review (feedback) | The owner | e.g. `team:Marketing` |
| Marketing Requests | The owner | e.g. `team:Marketing` |
| Ad Campaigns | The owner | e.g. `team:Marketing` |
| Asset Library | The owner | e.g. `team:Marketing` |
| Christmas Card Request | The owner | e.g. `team:Executive` |

Routing and approval rules will reference **`team:<Team name>`** (everyone active in that team, as in the sheet,
capitals ignored) or **`person:<email>`** (one person, by @overyondr.com email), e.g.
`approvers: ["person:<owner's email>", "team:Design"]`. A team rule follows the sheet automatically (joiners and
leavers); a person rule doesn't change when someone moves teams. Where a rule needs a person's line manager, use
their `manager` field. The rules themselves (which portal uses which) are owner decisions and are recorded in
[Decisions](10-decisions-log.md) when made; nothing enforces team approvers yet.

## Setup: the service account (owner, browser only)

Owner approved 2 Dec 2026, so the directory keeps updating without a chat session. About 10 minutes. The code is
already live: once the key is added, the sign-in Worker takes over at its next scheduled run (no KV edit), and the
Claude refresh task's import stops itself.

1. **Google Cloud** — open console.cloud.google.com signed in with your Yondr account. In the project picker at the
   top, choose **`overyondrdev-sign-in`** (the project of the Yondr sign-in).
2. *☰ → APIs & Services → Library* → search **Google Sheets API** → open it → **Enable**.
3. *☰ → IAM & Admin → Service accounts* → **+ Create service account** → name `yondr-directory-reader` (the ID fills
   in) → **Create and continue** → leave *Grant this service account access to project* **empty (no roles)** →
   **Continue** → **Done**.
4. Click `yondr-directory-reader` → tab **Keys** → **Add key → Create new key → JSON → Create**. A `.json` file
   downloads: it *is* the key. Don't email it, upload it or paste it in a chat.
   - If Google says **"Service account key creation is disabled"**, the organization policy
     `iam.disableServiceAccountKeyCreation` (on newer organizations `iam.managed.disableServiceAccountKeyCreation`)
     blocks it. An organization admin (**Allie**, who needs the *Organization Policy Administrator* role) does this,
     with project `overyondrdev-sign-in` selected: *☰ → IAM & Admin → Organization policies* → filter *Disable service
     account key creation* → open it → **Manage policy** → *Applies to:* **Override parent's policy** → add a rule,
     *Enforcement:* **Off** → **Set policy**. Only this project is affected. Wait a minute, then repeat step 4.
5. Still on `yondr-directory-reader`, tab **Details**: copy its **Email** (`yondr-directory-reader@<project-id>.iam.gserviceaccount.com`).
6. Open the **Yondr Team Contact List** (docs.google.com/spreadsheets/d/1ZH-_cFxZ2dlYUC37wVrs8cZDcEu95oh6Eop7LlWSCkU)
   → **Share** → paste that email → role **Viewer** → untick **Notify people** → **Share** (if Google warns that the
   address is outside your organization, choose *Share anyway*; nothing else is shared with it).
7. **Cloudflare** (dash.cloudflare.com, the main account `3fac6c19…8085`) → **Workers & Pages** → `yondr-auth` →
   **Settings → Variables and Secrets → + Add** → Type **Secret**, Variable name **`DIRECTORY_SA_KEY`**, Value: open the
   `.json` file in TextEdit or Notepad, select all, copy, paste → **Deploy**. Then delete the downloaded file (and empty
   the bin).
8. **Check** after the next scheduled run (01:23, 07:23, 13:23 or 19:23 UTC): Ops → Overview → *People directory*
   says **"via the service account"** with the people count, and https://auth.overyondrdev.com/api/people/status (signed
   in) shows `"ok": true, "source": "service-account"`. No KV edit is needed: the Worker takes over by itself as soon as
   the secret exists.
9. Switch off the scheduled Claude task **"overyondrdev.com people directory refresh"** (claude.ai → Scheduled tasks).
   Until you do, it stops itself: its import refuses to run once the service account has synced successfully.
10. Ops → **Keys**: set an expiry reminder for `DIRECTORY_SA_KEY` (Google keys don't expire by default; rotate yearly:
    create a new JSON key, replace the secret, delete the old key under *Keys*).

If the service account fails (for example the sheet isn't shared yet), the directory keeps the last list, Ops shows
the error, and the Claude task (if still on) keeps the list fresh meanwhile.

The key is listed in the Ops **Keys** calendar.
