import { rawAll, rawRun } from "./db";
import { seedSurveyCopy } from "./survey-seed";

import { DEFAULT_AVAILABILITY } from "./calendar";

async function has(sql: string, args: (string | number)[] = []) {
  const rows = await rawAll<{ c: number }>(sql, args);
  return Number(rows[0]?.c ?? 0) > 0;
}

export async function backfillStudio() {
  if (!(await has("SELECT COUNT(*) AS c FROM workflows WHERE key IN ('inquiry_followups','stop_on_booking','post_consult','contract_signed')"))) {
    const workflows = [
      ["inquiry_followups", "Inquiry follow-ups", "After a wedding inquiry, email on day 1, day 3, and day 7. If they still have not booked, mark the deal Cold / Lost.", "Wedding inquiry created", JSON.stringify(["Send inquiry received", "Follow-up 1 after 1 day", "Follow-up 2 after 3 days", "Follow-up 3 after 7 days", "Mark Cold / Lost"])],
      ["stop_on_booking", "Consultation booked stops follow-ups", "When a consultation is booked, cancel the remaining inquiry emails and move the deal to Appointment Booked.", "Consultation booked", JSON.stringify(["Cancel pending follow-ups", "Move deal to Appointment Booked", "Send booking confirmation"])],
      ["post_consult", "Post-consult follow-up", "Two hours after a consultation ends, if the deal is still Appointment Booked, send a follow-up and move it to Consultation Complete.", "Consultation end time", JSON.stringify(["Wait until 2 hours after the call", "Send post-consult email", "Move deal to Consultation Complete"])],
      ["contract_signed", "Contract signed", "When a couple signs, create the 50% deposit invoice and email the pay link plus the questionnaire.", "Agreement signed", JSON.stringify(["Store signature, time, and IP", "Create 50% deposit invoice", "Email the pay link and questionnaire"])],
    ];
    for (const row of workflows) {
      await rawRun(
        "INSERT OR IGNORE INTO workflows (key, name, description, trigger_label, steps, enabled) VALUES (?, ?, ?, ?, ?, 1)",
        row,
      );
    }
  }
  // Templates for the After delivery automation. INSERT OR IGNORE keeps any wording Dylan has already edited.
  await rawRun(
    `INSERT OR IGNORE INTO email_templates (key, name, subject, body) VALUES
     ('delivery_review', 'After delivery: thank you and review', 'Thank you, {{first_name}}', ?),
     ('wedding_anniversary', 'After delivery: wedding anniversary', 'Happy anniversary, {{couple_names}}', ?)`,
    [
      "Hi {{first_name}},\n\nIt has been a couple of weeks since your films went up, and I hope you have watched them more than once. Thank you for trusting me with your day.\n\nIf you have a minute, a short review helps other couples find me more than anything else:\nREVIEW_LINK\n\nYour films are always here: {{delivery_url}}\n\nDylan",
      "Hi {{first_name}},\n\nA year ago today was your wedding. Happy anniversary to you both.\n\nIt might be a good night to watch your film again: {{delivery_url}}\n\nIf friends of yours are planning a wedding, I would be grateful if you passed my name along.\n\nDylan",
    ],
  );
  // Spangler Media versions, sent to commercial and real-estate clients instead of the wedding wording.
  await rawRun(
    `INSERT OR IGNORE INTO email_templates (key, name, subject, body) VALUES
     ('contract_ready_media', 'Spangler Media: agreement ready', 'Your agreement with Spangler Media is ready to sign', ?),
     ('contract_signed_media', 'Spangler Media: agreement signed', 'Signed. Your deposit invoice is inside', ?),
     ('inquiry_received_media', 'Spangler Media: inquiry received', 'Thanks for reaching out to Spangler Media', ?)`,
    [
      "Hi {{first_name}},\n\nYour agreement for {{package_name}} is ready to review and sign:\n{{contract_url}}\n\nIt covers the services, the total of {{total}}, and the deposit of {{deposit}}. Once it's signed, your deposit invoice opens right away.\n\nAny questions, just reply here.\n\nDylan\nSpangler Media",
      "Hi {{first_name}},\n\nThanks for signing. Your shoot is reserved once the deposit of {{deposit}} is paid:\n{{invoice_url}}\n\nI'll confirm the details and anything I need from you before the day.\n\nDylan\nSpangler Media",
      "Hi {{first_name}},\n\nThanks for reaching out. I have your project details and will reply with availability and next steps.\n\nDylan\nSpangler Media",
    ],
  );
  await rawRun(
    `INSERT OR IGNORE INTO email_templates (key, name, subject, body) VALUES
     ('realtor_invoice', 'Spangler Media: realtor booking invoice', 'Your Spangler Media booking for {{venue}}', ?),
     ('delivery_review_media', 'Spangler Media: after delivery review', 'Thanks for working with Spangler Media', ?)`,
    [
      "Hi {{first_name}},\n\nHere is your booking for {{package_name}} at {{venue}}:\n{{invoice_url}}\n\nThe total is {{total}}. Review the short service terms on that page, tick the box, and pay to lock in the shoot.\n\nAny questions, just reply here.\n\nDylan\nSpangler Media",
      "Hi {{first_name}},\n\nThanks again for the project. If you were happy with the work, a short review helps other businesses and agents find me:\nREVIEW_LINK\n\nYour files are always here: {{delivery_url}}\n\nDylan\nSpangler Media",
    ],
  );
  if (!(await has("SELECT COUNT(*) AS c FROM settings WHERE key = 'availability'"))) {
    await rawRun("INSERT INTO settings (key, value) VALUES ('availability', ?)", [JSON.stringify(DEFAULT_AVAILABILITY)]);
  }
  const inbound: [string, string, string, string, string, string, string][] = [
    ["mail_in_elena", "c_elena", "d_elena", "elena.vasquez@example.com", "Re: Saturday at the Ryland", "Hi Dylan, Saturday works. We are leaning Signature because we want the speeches. Can we talk through the timeline?", "2026-11-16T15:00:00.000Z"],
    ["mail_in_sasha", "c_sasha", "d_sasha", "sasha.kim@example.com", "Question about the highlight", "Would the Classic package still include the ceremony film if we add an extra hour?", "2026-11-12T18:30:00.000Z"],
    ["mail_in_maple", "c_maple", "d_maple", "casey.nguyen@example.com", "18 Maple Lane", "Listing goes live next Friday. Can you shoot photos, a drone tour, and floor plans the morning of the 30th?", "2026-11-17T14:10:00.000Z"],
  ];
  for (const [id, contactId, dealId, email, subject, body, at] of inbound) {
    if (await has("SELECT COUNT(*) AS c FROM email_log WHERE id = ?", [id])) continue;
    if (!(await has("SELECT COUNT(*) AS c FROM contacts WHERE id = ?", [contactId]))) continue;
    await rawRun(
      `INSERT INTO email_log (id, contact_id, deal_id, template_key, to_email, subject, body, status, direction, created_at)
       VALUES (?, ?, ?, 'inbound', ?, ?, ?, 'received', 'inbound', ?)`,
      [id, contactId, dealId, email, subject, body, at],
    );
  }
  if (!(await has("SELECT COUNT(*) AS c FROM contracts WHERE id = 'ct_sasha'")) && (await has("SELECT COUNT(*) AS c FROM contacts WHERE id = 'c_sasha'"))) {
    await rawRun(
      `INSERT INTO contracts (id, contact_id, deal_id, title, body, status, token, created_at, viewed_at)
       VALUES ('ct_sasha', 'c_sasha', 'd_sasha', 'Wedding Client Agreement', ?, 'viewed', 'sign_sasha', ?, ?)`,
      [
        "Demo agreement for Sasha Kim & Drew Alvarez. They opened the link and have not signed.",
        "2026-11-10T15:00:00.000Z",
        "2026-11-11T19:12:00.000Z",
      ],
    );
  }
  if (!(await has("SELECT COUNT(*) AS c FROM invoices WHERE id = 'inv_sasha'")) && (await has("SELECT COUNT(*) AS c FROM contacts WHERE id = 'c_sasha'"))) {
    await rawRun(
      `INSERT INTO invoices (id, contact_id, deal_id, contract_id, title, amount_cents, status, token, due_at, kind, sent_at, created_at)
       VALUES ('inv_sasha', 'c_sasha', 'd_sasha', 'ct_sasha', '50% deposit — Sasha Kim & Drew Alvarez', 180000, 'sent', 'pay_sasha', ?, 'deposit', ?, ?)`,
      ["2026-11-14T00:00:00.000Z", "2026-11-10T15:05:00.000Z", "2026-11-10T15:05:00.000Z"],
    );
  }
  await seedSurveyCopy();
}
