# yondr-auth — Google sign-in for overyondrdev.com

**https://auth.overyondrdev.com** signs Yondr people in with their Google Workspace account and gives them one
session that every `*.overyondrdev.com` site accepts: the website (`overyondrdev.com`, `www`, `v1`, `v2`), the ad
library (`ads`), marketing requests (`requests`) and Christmas cards (`cards`).

It replaces Cloudflare Access logins, which cost a Zero Trust seat for every person who signs in. Access is set to
**Bypass** for these hosts, so each site checks the session itself and nothing is public.

## How it works

1. A site sees no valid `yondr_session` cookie and redirects to `https://auth.overyondrdev.com/login?return=<url>`.
2. `/login` sends the person to Google (OpenID Connect, Authorization Code flow with PKCE, `state` and `nonce`,
   `hd=overyondr.com`).
3. `/callback` exchanges the code, verifies Google's ID token (signature, issuer, audience, expiry, nonce) and only
   accepts **verified** accounts whose Workspace domain (`hd`) **and** email domain are `overyondr.com`.
4. It sets `yondr_session`: an ES256-signed token (12 hours) in a cookie for `.overyondrdev.com` (HttpOnly, Secure,
   SameSite=Lax), and sends the person back. Returns only go to `https://*.overyondrdev.com`.
5. Each site verifies the cookie with `src/session.js` and the public key in its `YONDR_AUTH_PUBLIC_JWK` variable.
   Copies of `session.js` live in `src/worker/` and in the digital-ads-portal (`src/yondr-session.js`),
   christmass-cards and marketing-request-portal repos. CI checks the copy in this repo; digital-ads-portal and
   christmass-cards compare theirs with this one in their own CI. When `session.js` changes, copy it unchanged into
   the other repos too.

`/logout?return=<url>` ends the session everywhere. `/.well-known/jwks.json` publishes the public key.

**Brief hiccups.** Every call to Google has an 8-second limit. It is tried again on a network error, a timeout or a
5xx: 3 tries for Google's keys, 2 for the code exchange. A used code is refused with a 400, so a repeat can't sign
anyone in twice. If Google's keys can't be fetched, the keys already held keep working. If Google still doesn't answer,
the person sees "Let's try that again" with **Continue**, which starts again and returns to their site. Any other
failure shows "Something went wrong" with **Try again**. Never a blank page. Directory reads from KV are tried 3 times,
and the freshness check and the sync never fail a request. The people picker retries twice on a network error or a 5xx
and never caches a failure (`test/resilience.test.mjs`).

## Setup (once)

1. **Google Cloud** (a Google Workspace admin for overyondr.com):
   - console.cloud.google.com → create a project `overyondrdev-sign-in`.
   - APIs & Services → **OAuth consent screen** → User type **Internal** (only overyondr.com accounts), app name
     `Yondr (overyondrdev.com)`, support email, scopes `openid`, `email`, `profile`.
   - APIs & Services → **Credentials** → Create credentials → **OAuth client ID** → **Web application**, name
     `yondr-auth`, Authorized redirect URI `https://auth.overyondrdev.com/callback`. Copy the client ID and secret.
2. **Cloudflare** → Workers & Pages → `yondr-auth` → Settings → Variables and Secrets → add as **Secret**:
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. (`SESSION_PRIVATE_JWK` is already set.)
3. **Cloudflare Zero Trust** → Access → Applications: a **Bypass** application for `auth.overyondrdev.com`, then
   switch the `overyondrdev.com` application to **Bypass** once sign-in works: step by step in [CUTOVER.md](CUTOVER.md).

## Rotating the session key

Generate a new ES256 JWK with a new `kid`, `npx wrangler -c auth/wrangler.jsonc secret put SESSION_PRIVATE_JWK`,
and put its public part in every site's `YONDR_AUTH_PUBLIC_JWK`; everyone signs in again.

## People directory (name and email autofill)

Every name/email field on overyondrdev.com autofills from the **Yondr Team Contact List** Google Sheet (owner decision,
27 Nov 2026). This Worker keeps the copy and serves the shared picker; the sites only load it.

- **Sync** (`src/directory.js`): 4 times a day (cron `23 1,7,13,19 * * *`, UTC) and, as a safety net, in the background
  when someone uses the picker and the last attempt is over 7 hours old. It reads the sheet with a **read-only Google
  service account** and stores in KV `yondr-directory` only first name, last name, email and title, plus `team` and
  `manager` (an @overyondr.com email) when the sheet has the optional **Team**/**Department** and **Manager**/**Manager
  E-Mail** columns (headers matched case-insensitively; without them records are exactly as before) — **never phone
  numbers or locations**. Rows without a valid @overyondr.com email are skipped and listed (by row number) in the
  status. An update that would remove more than **20 %** of people at once is **not applied** (a filter or sorting slip
  in the sheet can't wipe the directory) and the status says why. People removed from the sheet stay as inactive:
  not suggested any more, but `/api/people/lookup` still names them on old records.
- **API** (signed-in staff only; credentialed CORS for `https://*.overyondrdev.com`; GET only):
  `GET /api/people` → `{ updated, people: [{ name, email, title, team, manager, photo }] }` (active people; `team`,
  `manager` and `photo` are `""` when not set);
  `GET /api/people/lookup?emails=a,b` → the same fields for known addresses (inactive included, with `active`);
  `GET /api/people/photos?emails=a,b` → `{ photos: { email: url } }`, the Google profile photos of those people (of
  everyone who has one, without `emails`), including people who have signed in but aren't in the sheet; people
  without a photo are left out (`cache-control: private, max-age=300`);
  `GET /api/people/teams` → `{ updated, teams: [{ name, count }], without_team }` (active people, largest team first;
  team names compared case-insensitively);
  `GET /api/people/status` → `{ ok, error, last_ok, last_attempt, active, inactive, skipped_rows, history, source,
  source_since, with_team, teams }` (no names; `with_team`/`teams` are counts).
- **Picker** (`src/people-picker.client.js`, served at `https://auth.overyondrdev.com/people-picker.js`): no
  dependencies, ARIA 1.2 combobox, at most 6 matches, recent picks on an empty field, works under strict CSPs
  (constructed stylesheet; no inline styles). Each suggestion shows the name over "Title · Team · email";
  `data-people-team="Design"` (comma-separated for several) limits a field to a team, and is ignored while nobody in
  the directory has a team. `people:select` carries `{ name, email, title, team, manager }`. Usage and rules:
  `docs/PLATFORM.md` §8; teams and approvers: handbook 05.

### Profile photos (avatars)

So people recognise each other across the sites (owner, 11 Dec 2026), `/callback` keeps each person's Google profile
photo: the `picture` claim of the ID token, only after the account has passed the sign-in checks (verified,
`hd` and email `overyondr.com`). It is stored in KV under its own key, `directory:photos` (`{ email: { url, at } }`,
`src/directory.js` `recordPhoto`), apart from the sheet data, so the sync never touches it. Only `https` addresses on
`lh3.googleusercontent.com` are kept. It is written in the background (`waitUntil`), so it never delays or fails a
sign-in, and only when the photo changed or is a week old (no KV write on most sign-ins). When Google sends no picture
any more, the stored one is removed. **The session is unchanged**: no picture in `yondr_session`, `session.js`
untouched. People who haven't signed in since the change have no photo yet: sites show their initials. The sheet has
no photo column, and there is no admin upload.

A site shows a photo with `<img src="<photo>" alt="…" referrerpolicy="no-referrer">` and adds exactly
`https://lh3.googleusercontent.com` to its CSP `img-src` (Marketing Requests does; `docs/PLATFORM.md` §8).

### Today: fed by the owner's Google Sheets connection (owner decision, 28 Nov 2026)

Until the service account below is set up, a **scheduled Claude task** ("overyondrdev.com people directory refresh",
4 times a day) reads the sheet's First, Last Name, E-Mail and Title columns through the owner's Google Sheets
connector and loads them with `scripts/import-directory.mjs` (same rules: no phones or locations, bad rows skipped,
20 % guard, leavers inactive), writing KV `yondr-directory` through the Cloudflare API. `directory:meta.source` is
`owner-connector`; while it is and `DIRECTORY_SA_KEY` is unset, the Worker's own cron leaves the data alone. Adding the
key below switches to the service account automatically at the next scheduled run, no KV edit needed: on success
`directory:meta.source` becomes `service-account` (with `source_since` and `previous_source`), and from then on the
import script refuses to run (exit code 3), so the Claude task can't overwrite it; switch the task off. If the service
account fails, the stored list is left alone, `source` stays `owner-connector`, `last_attempt_source` is
`service-account` and `error` says why (Ops shows it). `/api/people/status` also returns `source` and `source_since`.

### Setup of the service account (owner, browser only)

Same rules as the import: only the First, Last Name, E-Mail and Title columns; never phones or locations; values
trimmed; rows without a valid @overyondr.com email skipped and listed; the 20 % guard; leavers kept inactive. The
sheet has one tab (`Sheet1`); the Worker reads `A1:Z2000` of the first tab (var `DIRECTORY_RANGE` to change it).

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

## Develop

```sh
cd auth
npm run check        # syntax + unit tests (Node's test runner, no dependencies)
npx wrangler -c wrangler.jsonc deploy   # from a cloud session: CLOUDFLARE_API_TOKEN=dummy CLOUDFLARE_ACCOUNT_ID=3fac6c19097c5692e17198cffa818085
```

A deploy doesn't touch the directory: the data and `directory:meta` live in KV, and without `DIRECTORY_SA_KEY` the
cron leaves owner-connector data alone.
