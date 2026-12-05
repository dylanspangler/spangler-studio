# Spangler Studio

A self-hosted studio for Dylan Spangler: the DS Wedding Films site, the Spangler Media site, and the private CRM that used to live in VidLead (a GoHighLevel account). One Next.js app. SQLite on your machine. A free Turso database when you deploy.

The public sites use the copy from dsweddingfilm.com and spanglermediaco.com. Film stills that cannot be downloaded are labeled placeholders, except for YouTube thumbnails of the published wedding films. Demo contacts are fictional `@example.com` records. The real VidLead export stays out of git.

## Run it

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:4317](http://127.0.0.1:4317).

- Wedding site: `/`
- Spangler Media: `/media`
- Studio: `/admin`

Local sign-in, until you set a password:

- Email: `dylan@spanglermediaco.com`
- Password: `clinton-studio`

The first launch creates `data/studio.db` and fills it with demo couples, both other pipelines, a delivery page at `/d/nora-and-luis` (galleries you publish get a random ending, like `/d/nora-and-luis-3f9a1c7b2e`, so they cannot be guessed), and a signable agreement at `/sign/sign_hannah`.

## What the main loop does

1. A couple submits the eight-field inquiry on `/inquire` (name, email, phone, wedding date, venue, budget, details, how they found you). That creates a contact and a Wedding Projects deal.
2. Three follow-ups are scheduled (day 1, day 3, and day 7). If they never book, the deal moves to Cold / Lost.
3. Booking a 30-minute consultation (`/book`) moves the deal to Appointment Booked and cancels those follow-ups. Notice is 24 hours. The window is 21 days. Hours are Monday–Saturday, 9:00 AM–8:00 PM Eastern (the last 30-minute call starts at 7:30), with a 30-minute gap kept around other calls and calendar events.
4. After the consult, send an estimate from Tools → Estimates. That emails the couple and, if the post-consult automation is on, follows up two days later if they have not accepted. Accepting the estimate sends the agreement and a 50% deposit invoice.
5. The couple types their name on the agreement. The signature, time, and IP are stored.
6. Signing creates the deposit invoice if one is not already open. With no Stripe key, the pay page records a test payment and does not charge a card.
7. Tools → Delivery is the film page builder. Pick the couple, paste a Google Drive folder, and use Fill tiles. Matching runs when `GOOGLE_DRIVE_ACCESS_TOKEN` or `GOOGLE_DRIVE_API_KEY` is set. Without a credential, paste the four file links yourself and publish. The same builder is on the contact.

Email is dry-run unless `RESEND_API_KEY` is set. Dry-run messages are in Admin → Automations. Nothing is sent to real people out of the box.

## Environment

Copy `.env.example` to `.env.local`.

| Variable | Purpose |
| --- | --- |
| `ADMIN_EMAIL` | Studio login. Defaults to dylan@spanglermediaco.com. |
| `ADMIN_PASSWORD` | Studio password. Defaults to clinton-studio. Set this before a public deploy. |
| `SESSION_SECRET` | Cookie signing secret. Set a long random string in production. |
| `APP_URL` | Public URL used inside emails. Defaults to http://127.0.0.1:4317. |
| `DATABASE_URL` | LibSQL URL. Omit it locally (uses `data/studio.db`). On Vercel, use a Turso `libsql://` URL. |
| `DATABASE_AUTH_TOKEN` | Turso token. |
| `RESEND_API_KEY` | When set, email actually sends through Resend. Leave empty for dry-run. |
| `EMAIL_FROM` | From address Resend will accept. |
| `STRIPE_SECRET_KEY` | Stripe secret. Use `sk_test_...`. Live keys are refused unless `STRIPE_ALLOW_LIVE=1`. |
| `STRIPE_ALLOW_LIVE` | Set to `1` only when you intend to charge real cards. |
| `CRON_SECRET` | Bearer token for `POST /api/cron/automations`. |
| `FOLLOWUP_MINUTES` | Optional. If set, follow-ups are spaced in minutes instead of days, for testing. |
| `NEXT_PUBLIC_CAL_LINK` | Optional Cal.com link shown under the native calendar. |
| `CAL_WEBHOOK_SECRET` | `POST /api/webhooks/cal` must send it as `x-webhook-secret`. Required in production: the webhook is refused until it is set. |
| `IMPORT_CONTACTS_CSV` | Path for `npm run import:contacts`. |
| `GOOGLE_DRIVE_ACCESS_TOKEN` | Lists a delivery folder and matches film filenames. Optional. |
| `GOOGLE_DRIVE_API_KEY` | Same listing when you do not have a user token. Optional. |

## Import the VidLead contacts

Do not commit `exports/contacts.csv`.

Admin → Import accepts the CSV in the browser. Or, from a path git will not track:

```bash
mkdir -p imports
cp /path/to/contacts.csv imports/contacts.csv
npm run import:contacts -- imports/contacts.csv
```

`imports/` and `*.csv` are gitignored. The importer refuses a file inside the repo that git would track. It matches on email, keeps tags, and stores extra columns as custom fields. It does not create deals and does not send email.

`npm run seed` only creates demo data when the database is empty. `SEED_RESET=1 npm run seed` wipes the database and refuses if any contact email is not `@example.com`, so a real import cannot be deleted by accident.

## Deploy (Cloudflare Workers)

The app runs on Cloudflare Workers through the OpenNext adapter. The CRM needs a Turso database, because Workers have no disk.

1. Create a free [Turso](https://turso.tech) database. Note its `libsql://` URL and create a read-write token.
2. Sign in to Cloudflare once: `npx wrangler login`.
3. Add the server settings as secrets (each command asks for the value, so it never lands in your shell history or in git):
   ```
   npx wrangler secret put DATABASE_URL
   npx wrangler secret put DATABASE_AUTH_TOKEN
   npx wrangler secret put ADMIN_EMAIL
   npx wrangler secret put ADMIN_PASSWORD
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put CRON_SECRET
   npx wrangler secret put APP_URL
   ```
4. Deploy: `npm run cf:deploy`. The first deploy gives a `*.workers.dev` address; set `APP_URL` to it (or to the custom domain once it's attached).
5. The hourly automation run is a Cloudflare Cron Trigger (`wrangler.jsonc`), handled in `custom-worker.ts`. It calls `/api/cron/automations` with `CRON_SECRET`.
6. Stripe and Resend keys go on Admin → Connections, where they're encrypted with a key derived from `SESSION_SECRET`. Changing `SESSION_SECRET` later means pasting them again.

Test the Cloudflare build locally:
```
node scripts/local-libsql-server.mjs /tmp/studio.db 8081   # a stand-in database server for local tests only
npx opennextjs-cloudflare build
npx wrangler dev --config .wrangler.test.jsonc --port 4399 --ip 127.0.0.1 --test-scheduled
```
`.wrangler.test.jsonc` is a git-ignored copy of `wrangler.jsonc` without `global_fetch_strictly_public` (which would block the local database), and `.dev.vars` holds the local test settings (`DATABASE_URL=http://127.0.0.1:8081` and so on). The browser journeys in `scripts/e2e-*.cjs` run against it unchanged.

## Pipelines

Wedding Projects: New Inquiry, Nurturing, Appointment Booked, Consultation Complete, Estimate Sent, Contract Sent, Contract Signed, Deposit Paid, Delivered, Cold / Lost.

Business Projects (8): New Inquiry, Qualified, Proposal Sent, Contract Sent, Booked, In Production, Delivered, Lost.

Real Estate Projects (8): New Inquiry, Quote Sent, Booked, Shot, Editing, Delivered, Paid, Lost.

Estimate Sent and Deposit Paid come from the VidLead wedding pipeline. The other pipelines keep the stages this studio already used.

## Agreement text

Admin → Templates → Contract is the Wedding Client Agreement captured from VidLead. The export stopped at the Services / Package clause. That clause is completed with merge fields for the package, what is included, the total, the deposit, the wedding date, and the venue, and the template flags it for Dylan to review before a real couple sees it.

Email snippets from the same export are on the Email tab. Subjects were not in the export. The six behind-the-scenes stage rules are on Automations. Their step text was not in the export, so each rule is only the move its name describes.

## Still missing compared with VidLead

- SMS, Facebook, and Instagram inbox
- Subjects and the sentences the snippet export cut off with an ellipsis
- The unpublished step bodies of the six stage-move automations
- Two-way calendar sync, reminders, and round-robin booking
- A real e-sign certificate, countersignature, and PDF
- Stripe subscriptions, packages as Stripe products, and partial refunds
- The original photo and video files (this app links out to Google Drive)
- Funnels, memberships, reputation, and the rest of the GoHighLevel marketing suite
- Multi-user permissions

## Client workflow deployment

Use the existing persistent studio database. The admin contact record contains a separate private project link for each deal. Send that link only to its clients. The estimate email and consultation confirmation use it automatically. Package choices are quote requests; sending the priced estimate is still a studio action.

For payments, set the Stripe credentials in the host and register POST /api/webhooks/stripe for checkout.session.completed and checkout.session.async_payment_succeeded. Store the endpoint signing secret in STRIPE_WEBHOOK_SECRET. Verify a test-mode checkout, webhook delivery and matching invoice before enabling live charges. Production disables mock payments.

For scheduling, configure GOOGLE_CALENDAR_ID and the Google account that can read that calendar. Use offline OAuth with GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET and GOOGLE_CALENDAR_REFRESH_TOKEN for renewable access. GOOGLE_BUSY_CALENDAR_IDS accepts additional comma-separated IDs this account can read. Apple Calendar can subscribe to CRM calls after APP_URL and CALL_CALENDAR_FEED_KEY are set. Personal iCloud events are not imported by this subscription.

The call and payment email switches are under Automations and initially off. Set APP_URL, RESEND_API_KEY, EMAIL_FROM and CRON_SECRET before enabling them. The supplied Vercel cron runs daily; the admin dashboard also processes due jobs. A more frequent authenticated cron improves reminder timing. Before-due emails fall within three days of an invoice due date; overdue messages within the first seven days after it. Calls within the next 24 hours are eligible. The system records each reminder once per due date or scheduled call time.
