# 03 · Sign-in and access (no Cloudflare seats)

**Every overyondrdev.com site is private to Yondr staff.** People sign in once with their **@overyondr.com Google
account** at `auth.overyondrdev.com` and stay signed in to every site for **12 hours**.

![The Yondr sign-in page](images/sign-in-page.png)

## How it works

1. You open any overyondrdev.com page. The site looks for the `yondr_session` cookie. None, or expired? It sends you to
   `auth.overyondrdev.com/login`, which says where you're going.
2. **Continue with Google.** The sign-in Worker (`yondr-auth`) accepts only **verified Google Workspace accounts of
   overyondr.com** (both the Workspace and the email domain are checked). Personal Gmail is refused with a clear message.
3. It sets a signed (ES256) session cookie for `.overyondrdev.com`, 12 hours, and sends you back.
4. **Every site checks that cookie itself on every request**, static files included, with its own unchanged copy of
   `auth/src/session.js`. Pages redirect to sign-in; APIs answer 401.
5. Sign out anywhere: `auth.overyondrdev.com/logout` signs you out of every site.

The Google client is an **Internal** OAuth app in the Google Cloud project used for the sign-in. Its ID/secret and the
session signing key are secrets on `yondr-auth`. Key rotation: `auth/README.md`.

## The one exception: guests on the Brand Schedule

`schedule.overyondrdev.com` is shared with one person outside Yondr (an external designer with a personal Gmail).
The Yondr sign-in can't accept them: its Google client is Internal, so only @overyondr.com accounts can sign in. So
the Brand Schedule has its own sign-in page, `/signin`, with two options:

- **Yondr staff: Sign in with Google**, the normal path above. @overyondr.com addresses can never use the email box.
- **Guest: your email address.** If the address is a guest on the schedule's own member list, that browser is
  signed in. Otherwise: "This email doesn't have access. Ask Chad's team to add you." Attempts are rate-limited per
  network address.

**The owner's decision (10 Dec 2026), accepting the risk ("this is not that secret of a page")**: there is no email
check, so anyone who knows a guest's email address can view and comment as them (never edit). Every guest sign-in is
in the schedule's History and arrives in the owner's Inbox as a new device. The owner can sign any device out, or
remove the guest, in the schedule's Members page. An "Ask guests to confirm their email" setting exists, off by
default; it needs an email service.

The guest's cookie belongs to that host only (`__Host-` prefix, no Domain), so **no other site ever receives it**. It
is rolling: renewed on every visit, it ends after 90 days without a visit. `yondr-auth` and `session.js` are
unchanged: nothing about who can sign in anywhere else changed.

## Why no Cloudflare seats

![Sign-in without Cloudflare seats](images/diagram-sign-in-no-seats.png)

- **Cloudflare Access charges one Zero Trust seat per distinct person who logs in through it**, per month, whatever
  the login method. The account has **1 seat**. When about 25 colleagues signed in through Access, Cloudflare blocked
  everyone else ("used all of its available seats").
- **Bypass** rules don't log anyone in, so they cost nothing. So sign-in moved into our own Workers, and **every
  Cloudflare Access rule on overyondrdev.com is Bypass**, including the catch-all `*.overyondrdev.com` (owner decision,
  27 Nov 2026: *never use Cloudflare seats anywhere*).
- **Target:** Cloudflare Zero Trust → Overview shows **0 of 1 seats**.
- **Guard rails:**
  - Ops checks hourly that every site is listed in a Bypass rule **and that no Access rule on overyondrdev.com has a
    non-Bypass policy** (high alert if one appears).
  - Ops checks every 5 minutes that every site still demands sign-in (`site_exposed` alert if one answers signed out).
- **Never** set an overyondrdev.com Access policy back to "Allow". If you think you need to, ask the owner.

### What Bypass means for new sites

Because Access no longer blocks unknown hosts, **a new site's own session check is the only lock**. Follow the
checklist in [Runbooks → Add a new site](09-runbooks.md#add-a-new-site-or-portal) exactly: session check on every
request before the address goes live, and add the address to Ops' sign-in checks.

## Who can do what (roles)

Sign-in only proves you're Yondr staff. Each tool has its own roles:

| Tool | Roles | Managed in |
| --- | --- | --- |
| Feedback + Ops (one shared admin list) | Owner, Admin; everyone can leave feedback; staff see Ops' Status page | Feedback → **People & access**, or **Ops → People & roles** |
| Asset Library | Viewer, Contributor, Brand admin, Owner | Asset Library → **People & roles**, or **Ops → People & roles** |
| Marketing Requests | Requester, Approver, Marketing team, Marketing lead, Admin/Owner | Marketing Requests → **People & routing** (and the roles sheet in Drive); roles also in **Ops → People & roles** (approvers stay in the portal) |
| Ad Campaigns | Viewer, Editor, Admin, Owner | Ad Campaigns → **People**, or **Ops → People & roles** |
| Christmas cards | Staff (own list), Admin, Owner | Christmas cards → **/admin → Admins**, or **Ops → People & roles** |

Owner lists are secrets or database rows, never committed files.

**One place for every portal's roles: Ops → People & roles** (owners only; owner's decision, 4 Dec 2026). Owners see
everyone's role in every portal and grant or remove them there. **Each portal still enforces its own roles**: Ops sends
each change to that portal's own `/api/ops/roles` with the owner's own sign-in, so the portal's rules apply (e.g. only
owners make Brand admins in the Asset Library); Ops never writes another tool's database. Every change is logged in the
portal ("via Ops") and in the Ops audit log. Nobody can change their own role from Ops, owners set in a portal's
settings (`OWNER_EMAILS`) can't be changed there, and every portal keeps its last owner or admin. Who may use a portal's
endpoint is the portal's top role: owners of Feedback, the Asset Library and Christmas cards; admins of Ad Campaigns and
Marketing Requests (their settings owners are always admins).

**Staging twins** (e.g. `staging-requests.overyondrdev.com`) also accept a **test sign-in** for fictional test people,
so the automatic tests (and owners trying another role) can act as any role. It works only on staging and production
can't accept it: `docs/PLATFORM.md` §9.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| "Use your Yondr account" for a real colleague | They chose a personal Google account → *Use another account*. If it persists, their Workspace domain differs (see `docs/PLATFORM.md` §2) |
| "App blocked by administrator" | A Workspace admin marks the Yondr app as Trusted (admin.google.com → Security → API controls → App access control) |
| Signed out sooner than expected | Sessions last 12 hours; signing out on one site signs out everywhere |
| Cloudflare asks for a code or shows "seats used" | An Access rule isn't Bypass. Ops should already have alerted. Owner: Zero Trust → Access → Applications → set the policy to Bypass |

Deeper detail: `docs/PLATFORM.md` §2–3, `auth/README.md`, `auth/CUTOVER.md`.
