# Spangler Studio booking and correspondence QA

## Confirmed in an isolated database

Run `node --import tsx scripts/test-intake-failures.ts` after installing dependencies. The test creates labeled records, replaces outbound fetch with an offline stub and removes its temporary database after execution.

Two weddings for one contact retain separate dates and document chains. The selected project supplies the date and venue for message templates. Missing venue and date stay blank. A simulated provider failure is recorded against the selected project. An invalid project is rejected before attempting delivery.

New estimates and contracts preserve the sent terms and event details after contact and deal edits. Tested an odd-cent total, default and custom deposits, repeat acceptance, repeat signing, rejection of an over-total deposit, and two simultaneous simulated payment notifications. The invoice was marked paid once and only one payment activity was recorded.

## Workflow comparison

HoneyBook lets a template author insert client and project details into document text. Dubsado groups reusable fields by the records that supply them. The Spangler email and estimate-message editors now insert a named field where the cursor was placed, and contacts with multiple weddings have a project selection in Contacts and Conversations.

- [HoneyBook smart fields in text blocks](https://help.honeybook.com/en/articles/9061764-add-text-to-your-smart-files-in-honeybook)
- [Dubsado smart fields in templates](https://help.dubsado.com/en/articles/14363236-personalize-form-templates-with-smart-fields)

## Pending

Verify the updated client and admin workflows in the deployed build at desktop and mobile sizes. Verify account-backed email, Stripe test checkout and webhook delivery after the accounts are connected. The local payment notification test exercises CRM state changes only.

## Consultation calendar and client portal

The original scheduler offered 10 AM–4 PM Eastern and allowed adjacent calls. The default now opens at 9 AM with the final 30-minute call at 7:30 PM. The 30-minute gap between busy events and calls is enforced both when displaying availability and when writing a booking or reschedule. Existing explicitly customized hours are preserved unless the saved settings exactly match the former seed. Google free/busy provides anonymous time ranges. A synced appointment can therefore conservatively block moves immediately adjacent to its former time. Account-backed Google testing remains open.

Run `node --import tsx scripts/test-booking-window.ts` for the isolated calendar checks. The checks include winter and summer clock offsets, the exact 24-hour cutoff, concurrent adjacent bookings, boundaries around an external busy interval, public booking, project rescheduling, rejection of stale reschedule submissions, cancellation and reuse of the released time.

| Workflow | What the benchmark does | Spangler Studio check or decision |
| --- | --- | --- |
| Consultation | HoneyBook supports booking from a link or the project portal. Dubsado separates notice, slot spacing and event buffers. | Retained the existing public link and project portal. Enforced one 30-minute gap on both paths. |
| Contacts and opportunities | HoneyBook tracks projects by stage and keeps communications with their project. | Local tests distinguish two weddings for one contact and retain the selected project on outgoing replies. |
| Deposit and follow-up | HoneyBook offers reminders for the next payment due. | Code inspection found that Spangler considers every eligible unpaid invoice. Test a project with overlapping due dates before deciding whether to consolidate reminders. |
| Delivery | HoneyBook exposes shared galleries and payment files through the client portal. | Created a published gallery, an unpublished gallery, and a second project's gallery for the same contact. The selected project returned only its published gallery. Its milestones showed estimate acceptance, signature and simulated deposit payment. Actual Drive access remains open. |

- [HoneyBook client scheduling](https://help.honeybook.com/en/articles/3623399-how-clients-schedule-sessions)
- [Dubsado intervals and buffers](https://help.dubsado.com/en/articles/15546572-scheduler-intervals-and-buffers)
- [HoneyBook pipeline setup](https://help.honeybook.com/en/articles/9055367-8-steps-to-get-set-up-for-crm-success)
- [HoneyBook project email](https://help.honeybook.com/en/articles/2209144-email-clients-in-a-project)
- [HoneyBook payment reminders](https://help.honeybook.com/en/articles/2209077-send-manual-or-automatic-payment-reminders-in-honeybook)
- [HoneyBook client portal](https://help.honeybook.com/en/articles/6428603-what-clients-can-see-and-do-in-the-client-portal)
