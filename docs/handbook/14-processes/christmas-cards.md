# Christmas Card Request: process map

`cards.overyondrdev.com` · repo `Overyondrdev/christmass-cards` · checked against `main` after the Gmail drafts change and the streamlined send page (christmass-cards PRs #17, #18, 3 Dec 2026). Staging twin:
`staging-cards.overyondrdev.com` (fictional data; README "Staging").
Seasonal and live: avoid anything that signs people out or loses data.

## Purpose and who uses it

Staff list the clients who should get a Yondr Christmas card, with a checked postal address. The card team (admins)
checks the list, exports it for the mail house, closes registration, and then staff send a public **digital holiday
card** by email themselves.

**Roles** (`src/auth.js`, D1 `admins`):

| Role | Who | Can |
| --- | --- | --- |
| Staff | Every signed-in person | Add, edit and remove (archive) **their own** clients while registration is open |
| Admin (card team) | A row in `admins` with role `admin`, added by an **owner** | Everything except changing who has access: all clients, restore archived clients, export, mark addresses checked, settings; sees the admin list and its change log; keeps full access after closing |
| Owner | A row in `admins` with role `owner`, made by another owner (Admins tab → *Make owner*) | Same as admin, plus add/remove admins and make/unmake owners; can't be removed outright, and the last owner can't step down |

Recipients (clients) are customers, not users. They never sign in.

## The process

1. **Open.** An admin sets the settings: the display-only **Deadline shown to staff (doesn't close the list)**, an intro message, the department list, and
   optionally **Registration closes at** (date and time, Pacific).
2. **Add clients** (staff). One by one or by uploading a spreadsheet / pasting cells. Every address is checked
   (`src/address.js`: built-in rules, then the US Census geocoder or OpenStreetMap; Google if its key is set):
   - **invalid** → not saved; the person fixes it;
   - **suggested correction** → *Use suggested* (saved as **verified**) or *Keep mine* (saved as **needs review**);
   - **not found** → *Save anyway* (**needs review**);
   - checks passed but couldn't be confirmed → **unverified** ("basic check passed", counts as ready).
   A likely duplicate (same name, street and postcode) must be confirmed before saving.
3. **Staff manage their own list** (edit, remove) until registration closes. Changing an address re-checks it and
   resets its status. **Remove archives** the client (`archived_at`): it leaves their list, the admin list and the
   exports, but is never deleted; admins see it under the **Archived** filter and can **restore** it.
4. **Admins verify.** *Needs verification* lists clients with status needs review. An admin either asks the colleague
   (the app prepares the message to copy; it sends nothing) or marks the address **checked** (status **reviewed**).
5. **Export.** Admins export CSV (all, filtered, or needs verification only) for the mail house. Archived clients are
   left out unless the Archived filter asks for them (`archived=include` / `only`, with *Archived on/by* columns).
6. **Close.** Registration closes when the closing time passes, or when an admin ticks *Close the list*. Staff can no
   longer add, change or delete (API 403); their home page becomes the closed page with **Send the digital card**.
   Admins keep full access.
7. **Send the digital card** (staff), from their own Gmail, on the closed page: tabs **One client** (pick a client or
   type an email → live preview, *Edit message* → one primary button **Create Gmail draft**, or **Open in Gmail**
   when drafts aren't set up) and **Many clients** (tick clients with an email and/or paste addresses → **Create N
   drafts**, one personalised draft each, ≤ 200 per run, ~2/s; BCC under *More options*; not set up: *Copy addresses*
   + *Copy card*). Admins do the same for any filtered admin list (*Send the card to these*). *More options*: Copy
   card, Copy link, downloads. The Google token (gmail.compose) stays in the browser; the app stores and sends nothing.
   The public card at `/holiday` needs no sign-in and holds no data.
8. **Retire.** After the holidays an admin ticks *Retire the digital card*: `/holiday` answers "this card has ended"
   (410) and the staff home just says the list is closed. Admin, exports and data keep working. Unticking brings the
   card back. Data is never deleted (Ops backs it up nightly).

```mermaid
flowchart LR
  set[Admin: settings, closing time] --> open
  subgraph open [Registration open]
    add[Staff add client] --> chk{Address check}
    chk -->|invalid| add
    chk -->|verified / basic check passed| ready[Ready]
    chk -->|kept or not found| nr[Needs review]
    nr -->|admin: mark checked| rv[Reviewed]
    nr -->|admin asks colleague, colleague edits| chk
  end
  open -->|closing time passes or admin closes| closed[Closed: staff read-only]
  closed --> exp[Admin: export CSV for mail house]
  closed --> card[Staff: send the digital card]
  card -->|admin: retire| ret([Card retired, data kept])
```

## Who is told, and what needs action

**The app sends nothing.** There is no email, in-app or Slack notification. Gmail drafts of the digital card are
created by the person's own browser in their own Gmail (Google Identity Services + Gmail API, scope `gmail.compose`);
they send them themselves. The "Email <name>" button prepares a
message for an admin to copy and send from their own mail; the digital card is likewise sent by each person from their
own email. Staff see the deadline and closing status on the page.

**Feedback:** the staff pages carry the Yondr feedback widget (`data-project="cards"`, *Which part?* topics such as
My list, Admin list & filters, Digital card); never the public card `/holiday`.

## Permissions (enforced by the Worker)

| Action | Staff (open) | Staff (closed) | Admin / owner |
| --- | --- | --- | --- |
| Add a client, upload a list | yes | – | yes (open or closed) |
| See / edit / remove (archive) clients | own | see own (read-only) | all |
| See and restore archived clients | – | – | yes |
| Run an address check | yes | yes | yes |
| Mark an address as checked | – | – | yes |
| Overview, *Who added what*, export CSV | – | – | yes |
| Settings (deadline, closing time, close, retire, message, departments) | – | – | yes |
| See the admins and their change log | – | – | yes |
| Add / remove an admin; make / unmake an owner | – | – | **owners only** (not self; at least one owner always remains) |
| Send the card: client picker, Gmail drafts, Send to many | own clients | own clients | own, or any filtered admin list |
| See the public card `/holiday` | anyone, no sign-in | | |

Changes need a same-origin request (the Worker blocks cross-origin `Origin` headers).

## Where the rules live

| Rule | File |
| --- | --- |
| Roles (`admins` table), who manages them (`manageAccess`, `access_log`) | `src/auth.js`, `src/api.js`, `src/schema.js` |
| Closing, retire, settings, ownership of clients, archive/restore, admin routes, statuses (`STATUSES`, `storedStatus`) | `src/api.js` |
| Address checking | `src/address.js` |
| What `/`, `/list`, `/admin`, `/closed-preview` show; the public card and retire | `src/index.js`, `src/holiday.js` |
| Admin filters, needs-verification rule, the prepared message (`verifyMessage`) | `public/admin-filters.js` |
| Database | `src/schema.js` (additive only, then `npm run schema`) |
| Sending the card from Gmail: compose link, MIME drafts, address parsing, draft runner; Google token; CSP | `public/gmail.js`, `public/gmail-auth.js`, `public/closed.js`, `withGmailCsp` in `src/index.js` |
| Staging twin (test sign-in, reset, open/closed/retired switch) | `src/staging.js`, `src/test-people.js`, `e2e/` |

## How to change this process

1. Closing/retire rules: `settings()` and the closed check at the top of `handleApi` in `src/api.js`; pages in
   `src/index.js`. Address statuses: `storedStatus` in `src/api.js` and `src/address.js`.
2. Tests: `test/holiday.test.mjs` (closing, retire, admin access while closed), `test/access.test.mjs` (owners,
   archive), `test/staging.test.mjs`, `test/address.test.mjs`, `test/admin-filters.test.mjs`, `test/signin.test.mjs`,
   `test/gmail.test.mjs` (addresses, compose link, MIME, drafts, CSP).
   Run `npm run verify`.
3. Staging first: `npm run deploy:staging`, then the end-to-end tests (`e2e/`: open, admin, closed, retired, public
   card, permissions, Gmail with Google mocked); switch staging between open / closed / retired on its Staging tools page. Update the README and
   this map in the same PR.

## Known gaps and friction

- **No notifications.** Staff aren't reminded before the deadline or closing time, and aren't told when an admin flags
  one of their addresses; the card team copies and sends those messages by hand.
- **Two dates.** The *Deadline shown to staff (doesn't close the list)* is display-only; only *Registration closes
  at* (or *Close the list now*) actually closes. Settings shows both side by side; retiring the card also counts as
  closed.
- **Gmail drafts need a one-time Google setup** (owner): Gmail API enabled, `gmail.compose` on the consent screen
  and a Web OAuth client in project `overyondrdev-sign-in` (origins cards. and staging-cards.overyondrdev.com), then
  `GOOGLE_GMAIL_CLIENT_ID` in `wrangler.jsonc`. Until then staff get *Open in Gmail* (plain text + card link) and
  *Copy card*; admins see the status in Settings.
- **The admin list is separate** from the Feedback/Ops admin list and from every other portal's roles.
