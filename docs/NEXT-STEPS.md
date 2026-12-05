# Where launch prep stopped (2026-12-05)

## Done and tested
- All 9 unit tests (`env -u DATABASE_URL node --import tsx scripts/test-<name>.ts`) and the 3 browser journeys (74 checks) pass.
- Connections page (Settings > Connections): Stripe and Resend keys encrypted in the database; real charges need a switch plus a confirmation.
- Wedding emails can come from `weddings@spanglermediaco.com` (optional field on Connections); everything else comes from `dylan@spanglermediaco.com`.
- Booked-date referrals: add, remove and pause; booking feedback after the deposit; Google review buttons on delivery pages.

## Decisions made
- Domain is **spanglermediaco.com** (bought at Namecheap, email on Google Workspace). The CRM will live at **studio.spanglermediaco.com**.
- Hosting: Dylan doesn't want Vercel Pro ($20/month). The plan is **Cloudflare Workers**: free while testing, then the $5/month paid plan before real clients. Not started.
- Turso (free) is still the database.
- The VidLead (GoHighLevel) data will be imported as **Archived** with automations off, so no old client gets an email.

## Next, in order
1. Convert the app to run on Cloudflare Workers (OpenNext adapter), replace the Vercel cron with a Cloudflare Cron Trigger, and rerun every test there.
2. Dylan signs up: Turso (https://app.turso.tech) and Cloudflare (https://dash.cloudflare.com/sign-up). Secrets go into Cloudflare's settings, never into chat.
3. Check the Nameservers line for spanglermediaco.com at Namecheap. If the `studio.` address needs the DNS moved to Cloudflare, copy the Google Workspace MX and TXT records exactly so email keeps working.
4. Resend: verify the domain, then paste the key into Connections. Stripe test key, then a test payment, then a live key.
5. Build the "Connect with Google" button (Workspace internal app) for Calendar (VMD), Drive and Gmail.
6. VidLead export: Contacts CSV, Opportunities CSV, Payments/Transactions CSV, signed contract PDFs. Dylan exports them himself rather than giving a bot his login.
7. Recommended: make the GitHub repository private.
8. A separate session can work on the wedding site using `docs/WEDDING-SITE-BOT-PROMPT.md` (branch `wedding-site`).
