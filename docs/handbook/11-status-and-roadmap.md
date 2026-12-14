# 11 · Status and roadmap

_Updated 7 December 2026. The daily status report is the live view; this page is the summary._

## Live and working

- **The Yondr home** at overyondrdev.com (live 13 Dec 2026): what needs you across every portal, one thing at a time,
  with the sidebar as the app switcher and Cmd K search; Website Review at `/website`. The previous tile home stays at
  `/classic` until 20 Dec 2026.
- **Tours and the rail sidebar** in every portal (live 13 Dec 2026): one short tour per portal, once per person,
  tracked by login; the sidebar is the rail by default, peeks on intent and can be pinned.
- **Yondr Google sign-in** on every site. **0 Cloudflare seats**: every Access rule is Bypass, Ops alerts on any
  change, and the leftover seats from the old sign-in codes were removed on 30 Nov 2026.
- **Website V1** (Squarespace rebuild) and **V2** (redesign) as separate sites, each with the feedback widget and
  toolbar.
- **Marketing Requests, Ad Campaigns, Christmas cards**: live. Every one has the logo link back to the portal, a sticky
  header and the directory picker.
- **Feedback tool** (widget + admin) and **Yondr Ops**:
  - monitoring every 5 minutes, alerts by Resend email;
  - nightly backups and the monthly restore drill;
  - issues, deploys and rollback, keys calendar, access review;
  - auto-fix built but **off**.
- **People directory**: live with 106 people from the Team Contact List, refreshed 4 times a day through the owner's
  Google connection until the service account is set up (needs the owner, row 6); the switch-over is automatic.
- **Offsite backup copy** (2 Dec 2026): built and deployed; waits for the owner's setup (row 7).
- **Staging + end-to-end tests, pilot** (3 Dec 2026): Marketing Requests has a staging twin
  (`staging-requests.overyondrdev.com`, fictional data, test sign-in, emails in an Outbox) and Playwright tests of the
  main journey and permissions (9/9 green). The GitHub workflow runs once the owner adds its key (row 8).
- **Ad Campaigns staging + server-side rules** (3 Dec 2026): staging twin `staging-ads.overyondrdev.com` with e2e tests
  (12/12 green; key: row 9); viewers now only receive approved ads from the API; *a different person must approve*
  is a setting (off; row 10); deleting an ad, file or placement archives it (admins restore); feedback widget added.
- **Asset Library asset page rework** (4 Dec 2026): one download panel per asset; versions, extra files and managing
  assets are owners only (Manage asset; setting *Only owners manage assets*, on); *Brand guidelines* modal per asset
  (seeded for logos, fonts, colours and photos; "Coming soon" elsewhere; owners add more); personal collections; home is
  Featured assets, Your collections and Browse assets ([14 → Asset Library](14-processes/asset-library.md)).
- **Asset Library staging + notifications** (3 Dec 2026): staging twin `staging-assets.overyondrdev.com` with e2e
  tests (11/11 green; key: row 11); email notifications for review, publish/return, requests and rights ending within
  14 days (off until the Resend key is set: row 12); *Require review before publishing* is an owner setting (off; row
  13); "Can't find it?" links to Marketing Requests; feedback widget added (project `assets`).
- **Feedback staging + Feedback ↔ Ops** (3 Dec 2026): staging twin `staging-feedback.overyondrdev.com` with e2e tests
  (10/10 green; key: row 14); closing or deleting feedback cancels a queued auto-fix (owners told about one under way);
  verified / reverted / rejected fixes update the feedback item; emails to authors (one per item per hour, opt-out;
  off until the Resend key is set: row 15); *Staff can see everyone's feedback on a page* is an owner setting (off;
  row 16).
- **Security hygiene**: code scanning, Dependabot (npm + GitHub Actions, every repository), CI actions pinned to commit
  SHAs, a secret scan in CI, security headers, `npm audit` clean everywhere, and a blocking broken-link check on V1
  and V2 (December 2026 tidy-up: R11, R14, R15 closed).

## Needs the owner

| # | Item | Why | How |
| --- | --- | --- | --- |
| 1 | IT reply (emailed 30 Nov): allow mail from overyondrdev.com; the GitHub bot group address | Alerts reach work inboxes; robot account | Waiting on IT |
| 2 | Create the GitHub robot account `yondr-ops-bot` and move the auto-fix tokens to it | Auto-fix shouldn't depend on a personal account | Steps in the hub session; [07](07-auto-fix.md#switching-it-on-owner) |
| 3 | Then: auto-fix end-to-end test, and decide whether to switch it on | Auto-fix | [07](07-auto-fix.md) |
| 4 | Import the Asset Library photography (drag the four Drive folders into the importer) and give feedback | Photos are too big to move through the Drive connection | Asset Library → Import |
| 5 | Decide: Marketing Requests Assign/Reassign as short team dropdowns (recommended) or a team-only picker | People directory rule | Hub session |
| 6 | Set up the directory service account `yondr-directory-reader` (Google Cloud + share the sheet + one Cloudflare secret), then switch off the Claude refresh task | Directory refresh without a chat session | [05 → Setup](05-people-directory.md#setup-the-service-account-owner-browser-only) |
| 7 | Second Cloudflare account: enable R2, create bucket `yondr-backups-offsite` and a bucket-scoped R2 token; generate the encryption key in Ops (keep a copy outside Cloudflare); add three secrets to `yondr-ops` | Backups survive losing the main account | `yondr-ops` README "Offsite copy → Setting it up" |
| 8 | Create the staging CI key: https://staging-requests.overyondrdev.com/__staging/ → **Create a CI key** → paste it as the repository secret `STAGING_TEST_SESSION_KEY` (the page links to the GitHub form) | Automatic end-to-end tests on Marketing Requests staging | [Platform guide §9](../PLATFORM.md#9-staging-and-test-sign-in) |
| 9 | The same for Ad Campaigns: https://staging-ads.overyondrdev.com/__staging/ → **Create a CI key** → repository secret `STAGING_TEST_SESSION_KEY` in `digital-ads-portal` | Automatic end-to-end tests on Ad Campaigns staging | [Platform guide §9](../PLATFORM.md#9-staging-and-test-sign-in) |
| 10 | Decide whether to turn on **A different person must approve each ad** (Ad Campaigns → People → How reviews work; off today) | Separation of duties for ad approval | [14 → Ad Campaigns](14-processes/ad-campaigns.md) |
| 11 | The same for the Asset Library: https://staging-assets.overyondrdev.com/__staging/ → **Create a CI key** → repository secret `STAGING_TEST_SESSION_KEY` in `asset-library` | Automatic end-to-end tests on Asset Library staging | [Platform guide §9](../PLATFORM.md#9-staging-and-test-sign-in) |
| 12 | Asset Library email: Resend → API key (Sending access, `overyondrdev.com`) → Cloudflare → Workers → `yondr-asset-library` → Settings → Variables and Secrets → Secret `RESEND_API_KEY` | Notifications are off until then | `asset-library` README "Notifications" |
| 13 | Decide whether to turn on **Require review before publishing** (Asset Library → Settings & usage; off today) | Every asset reviewed before it is published | [14 → Asset Library](14-processes/asset-library.md) |
| 14 | The same for the Feedback tool: https://staging-feedback.overyondrdev.com/__staging/ → **Create a CI key** → repository secret `STAGING_TEST_SESSION_KEY` in `yondr-feedback` | Automatic end-to-end tests on Feedback staging | [Platform guide §9](../PLATFORM.md#9-staging-and-test-sign-in) |
| 15 | Feedback emails to authors: Resend → API key (Sending access, `overyondrdev.com`) → Cloudflare → Workers → `yondr-feedback` → Settings → Variables and Secrets → Secret `RESEND_API_KEY`. If emails don't arrive at work, IT adds `overyondrdev.com` to Gmail's approved senders ([Runbooks](09-runbooks.md#email-isnt-arriving)) | Authors are emailed about replies and status changes (sender feedback@overyondrdev.com) | `yondr-feedback` README "Emails to authors" |
| 16 | Decide whether to turn on **Staff can see everyone's feedback on a page** (feedback admin → People & access → Settings; off today) | Fewer duplicates; staff +1 each other's feedback | [14 → Feedback](14-processes/feedback.md) |

## In progress / next

- **Staging twins for the other portals** (Feedback, Ops, Website; Marketing Requests, Christmas cards, Ad Campaigns
  and the Asset Library have theirs),
  following [Runbooks → Add staging and end-to-end tests](09-runbooks.md#add-staging-and-end-to-end-tests-to-a-portal).
- **Asset Library live** (29 Nov 2026): logos and typography loaded; the owner imports the approved photography by
  dragging the four Drive folders into the bulk importer.
- **New portals, announced on the home page as Coming soon** (owner, 28 Nov 2026): **Deck Builder**, **Brand Guidelines**. Each launches as its own site following [Runbooks → Add a new site](09-runbooks.md#add-a-new-site-or-portal),
  then moves from `comingSoon` to `portals` in `src/pages/portal.astro`.

- **V2 launch-quality checks** (accessibility, page speed, SEO) **pass** since 30 Nov 2026 (colour contrast fixed on 17
  pages). Before launch: make the check blocking in CI, and write longer/shorter meta descriptions for `/privacy`,
  `/terms` and two blog posts (copy needed).
- **Christmas cards**: per-rep lists, and any card emails through Resend (after IT's reply). The old email-code sign-in
  and Access fallback were removed on 30 Nov 2026 (R8 closed).
- **Clean-up**: about 20 fully merged branches across the repositories need deleting. Cloud sessions can't delete branches, so the
  hub session does it through the owner's desktop app (Remote Control) once that is connected.

- **Cutover prep for V2** (7 Dec 2026, from the cutover readiness audit; all behind the sign-in, nothing public
  changed): the 46 `/s/` downloads self-hosted at the same paths; favicon.ico and apple-touch icon; 301s for every
  indexed or linked old URL, the old Squarespace redirects restored, and 16 customer resource pages (school, court,
  event and venue resources, LAUSD, parent survey) ported at their old URLs; the 8 blog posts published on Squarespace
  after the V1 snapshot added; and the Worker made cutover-ready (`/sitemap.xml`, RSS at `/blog?format=rss`, 301 for
  trailing slashes, and, only once the hosts are in `PUBLIC_HOSTS`: apex → www 301, HSTS, an enforced CSP and the
  production robots.txt; `npm run check:worker` simulates the flipped state). Overyondrdev/overyondr-website-v2
  #23–#26. **Still the owner's:** the DNS move (zone not on Cloudflare yet; export it first, email depends on it),
  where forms go (R7), analytics + consent + privacy policy, the campaign landers (P3) and events gallery, the
  `BLOCK_AI_CRAWLERS` switch (default mirrors the live robots.txt, which does not actually block AI crawlers), and
  sign-off.

## Later

- **overyondr.com cutover** to the signed-off site: **on hold by the owner (2 Dec 2026)**; no planning until they say. Needs:
  - owner sign-off;
  - V1/V2 parity or V2 readiness;
  - analytics re-added;
  - redirects verified;
  - a rollback plan;
  - DNS approval.
- **V2 forms:** Yondr no longer uses HubSpot (owner, 2 Dec 2026), so they won't be wired to it. Where V2's forms send
  their data is decided before the cutover (R7).
- Enforce the content security policy on V1 (R18): reviewed in December with no violations on any page type, but the
  HubSpot and Elfsight embeds' own loads still need a check in a real browser before it is switched on.

Risks are tracked in `docs/OPERATIONS.md` §3 (risk register). The weekly hygiene report reviews them.
