# 05 · People directory and autofill

**Rule (owner, 27 Nov 2026): every field where someone enters a Yondr person, now and in future, autofills from the
company directory.** That covers assignees, approvers, watchers, owners, reviewers, reps, admins, users and alert
recipients. Typing shows only the few relevant people, never a long dropdown.

![The people picker: type a few letters, pick a person](images/people-picker.png)

## What people see

- Type one or two letters of a first name, last name or email: **up to 6 matches**, each with initials, **name and
  job title**. No city or phone.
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
| 2. Keep only what's needed | First name, last name, @overyondr.com email, title. **Phone numbers and locations never leave the sheet.** |
| 3. Check | Rows without a valid @overyondr.com email are skipped and listed by row number. If an update would remove **more than 20 %** of people at once, it is **not applied** (a filter or sorting slip can't wipe the directory). |
| 4. Store | KV `yondr-directory`. People removed from the sheet become *inactive*: no longer suggested, but old records still show their name. |
| 5. Serve | `auth.overyondrdev.com/api/people` (signed-in staff only) and the shared picker script `auth.overyondrdev.com/people-picker.js`. |
| 6. Watch | Ops checks hourly: last good update, failures, held-back updates. Overview shows "People directory: N people, updated X ago". The daily digest lists who joined and who left. |

If a sync is missed, the next use of the picker after 7 hours triggers a catch-up in the background.

### Keeping the sheet healthy

- One row per person; **First**, **Last Name**, **E-Mail** (an @overyondr.com address) and **Title** columns. Column
  order doesn't matter; renaming those headers slightly is tolerated, removing them is not.
- Removing someone from the sheet removes them from suggestions at the next sync.
- Changes appear within about 6 hours. Need it sooner? Ask the hub session to run a sync.

## Adding the picker to a field (developers and agents)

1. Load the script once per page: `<script src="https://auth.overyondrdev.com/people-picker.js" defer></script>`.
2. Mark the field: `<input type="email" data-people>`. Options: `data-people-fill="name"`, `data-people-external`.
3. CSP: allow `https://auth.overyondrdev.com` in `script-src` and `connect-src`.
4. Listen for `people:select` (`detail = { name, email, title }`) to fill a Name field or add the person at once.
5. Keep server-side validation. Never add `<datalist>`s or custom staff dropdowns for people.

Not for: client/customer fields (e.g. Christmas card recipients) and someone's own profile name.
Full reference: `docs/PLATFORM.md` §8 and `auth/README.md` "People directory".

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
