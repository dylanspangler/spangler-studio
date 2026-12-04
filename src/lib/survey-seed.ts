import { rawAll, rawRun } from "./db";
import { catalogSeed, estimateTemplateBody, questionnaireTemplateFields, stageRuleSeed, weddingAgreement } from "./survey-catalog";
import { emailSnippets } from "./survey-copy";

async function count(sql: string, args: (string | number)[] = []) {
  const rows = await rawAll<{ c: number }>(sql, args);
  return Number(rows[0]?.c ?? 0);
}

async function setting(key: string) {
  return count("SELECT COUNT(*) AS c FROM settings WHERE key = ?", [key]);
}

export async function seedSurveyCopy() {
  await rawRun(
    `UPDATE workflows SET name = ?, description = ?, trigger_label = ?, steps = ? WHERE key = 'post_consult'`,
    [
      "Post-consult follow-up",
      "Sending an estimate emails the couple. If they have not accepted it within 2 days, the follow-up goes out. The VidLead step bodies after the first email were a wait-for-reply, not a second script.",
      "Estimate sent",
      JSON.stringify(["Email the estimate", "Wait 2 days for a reply", "Send the consultation follow-up if they have not accepted"]),
    ],
  );

  for (const snippet of emailSnippets) {
    if (await count("SELECT COUNT(*) AS c FROM email_templates WHERE key = ?", [snippet.key])) continue;
    await rawRun(
      `INSERT INTO email_templates (key, name, subject, body, category) VALUES (?, ?, ?, ?, 'email')`,
      [snippet.key, snippet.name, snippet.subject, snippet.body],
    );
  }
  if (!(await count("SELECT COUNT(*) AS c FROM email_templates WHERE key = 'estimate_default'"))) {
    await rawRun(
      `INSERT INTO email_templates (key, name, subject, body, category) VALUES ('estimate_default', 'Wedding estimate', 'Your wedding film estimate', ?, 'estimate')`,
      [estimateTemplateBody],
    );
  }

  if (!(await setting("vidlead_copy_v1"))) {
    const inquiry = emailSnippets.find((item) => item.key === "snippet_inquiry_new");
    const second = emailSnippets.find((item) => item.key === "snippet_inquiry_followup_2");
    const third = emailSnippets.find((item) => item.key === "snippet_inquiry_followup_3");
    if (inquiry) {
      await rawRun("UPDATE email_templates SET subject = ?, body = ? WHERE key = 'inquiry_received'", [inquiry.subject, inquiry.body]);
    }
    if (second) {
      await rawRun("UPDATE email_templates SET subject = ?, body = ? WHERE key = 'inquiry_followup_2'", [second.subject, second.body]);
    }
    if (third) {
      await rawRun("UPDATE email_templates SET subject = ?, body = ? WHERE key = 'inquiry_followup_3'", [third.subject, third.body]);
    }
    await rawRun("INSERT INTO settings (key, value) VALUES ('vidlead_copy_v1', '1')");
  }

  if (!(await setting("agreement_vidlead"))) {
    await rawRun("UPDATE contract_templates SET body = ? WHERE key = 'wedding'", [weddingAgreement]);
    await rawRun("INSERT INTO settings (key, value) VALUES ('agreement_vidlead', '1')");
  }
  if (!(await setting("agreement_layout_v2"))) {
    await rawRun("UPDATE contract_templates SET name = 'Client Service Agreement', body = ? WHERE key = 'wedding'", [weddingAgreement]);
    await rawRun("INSERT INTO settings (key, value) VALUES ('agreement_layout_v2', '1')");
  }

  if ((await count("SELECT COUNT(*) AS c FROM catalog_items")) === 0) {
    for (const item of catalogSeed) {
      await rawRun(
        `INSERT INTO catalog_items (id, name, kind, price_cents, details, active) VALUES (?, ?, ?, ?, ?, 1)`,
        [item.id, item.name, item.kind, item.price_cents, item.details],
      );
    }
  }

  if ((await count("SELECT COUNT(*) AS c FROM stage_rules")) === 0) {
    for (const rule of stageRuleSeed) {
      await rawRun(
        `INSERT INTO stage_rules (key, name, when_label, target_stage, enabled) VALUES (?, ?, ?, ?, 1)`,
        [rule.key, rule.name, rule.when_label, rule.target_stage],
      );
    }
  }

  await ensureStage("Estimate Sent", "Consultation Complete", "open");
  await ensureStage("Deposit Paid", "Contract Signed", "open");

  if (!(await setting("questionnaire_lead_days"))) {
    await rawRun("INSERT INTO settings (key, value) VALUES ('questionnaire_lead_days', '30')");
  }
  if (!(await setting("questionnaire_reminder_days"))) {
    await rawRun("INSERT INTO settings (key, value) VALUES ('questionnaire_reminder_days', '7')");
  }
  if (!(await setting("questionnaire_fields"))) {
    await rawRun("INSERT INTO settings (key, value) VALUES ('questionnaire_fields', ?)", [
      JSON.stringify(questionnaireTemplateFields),
    ]);
  }

  if (
    (await count("SELECT COUNT(*) AS c FROM contacts WHERE id = 'c_elena'")) &&
    !(await count("SELECT COUNT(*) AS c FROM estimates WHERE id = 'est_elena'"))
  ) {
    await rawRun(
      `INSERT INTO estimates (id, contact_id, deal_id, token, title, notes, status, total_cents, sent_at, created_at)
       VALUES ('est_elena', 'c_elena', 'd_elena', 'est_elena', 'Signature — Elena Vasquez & Marcus Hale', 'Seeded from the Signature package so the client page has something to open.', 'sent', 435000, ?, ?)`,
      ["2026-11-17T16:00:00.000Z", "2026-11-17T16:00:00.000Z"],
    );
    await rawRun(
      `INSERT INTO estimate_lines (id, estimate_id, name, amount_cents, quantity) VALUES ('est_elena_line', 'est_elena', 'Signature', 435000, 1)`,
    );
  }
  if (!(await setting("sample_stage_colors_v1"))) {
    await rawRun(
      `UPDATE deals SET stage_id = (
         SELECT id FROM stages WHERE pipeline_id = 'pipe_wedding' AND name = 'Contract Signed'
       ) WHERE id = 'd_hannah' AND stage_id IN (
         SELECT id FROM stages WHERE pipeline_id = 'pipe_wedding' AND name = 'Contract Sent'
       )`,
    );
    await rawRun(
      `UPDATE deals SET stage_id = (
         SELECT id FROM stages WHERE pipeline_id = 'pipe_wedding' AND name = 'Appointment Booked'
       ) WHERE id = 'd_elena' AND stage_id IN (
         SELECT id FROM stages WHERE pipeline_id = 'pipe_wedding' AND name = 'Estimate Sent'
       )`,
    );
    await rawRun("INSERT INTO settings (key, value) VALUES ('sample_stage_colors_v1', '1')");
  }
}

async function ensureStage(name: string, afterName: string, kind: string) {
  if (await count("SELECT COUNT(*) AS c FROM stages WHERE pipeline_id = 'pipe_wedding' AND name = ?", [name])) return;
  const after = await rawAll<{ position: number }>(
    "SELECT position FROM stages WHERE pipeline_id = 'pipe_wedding' AND name = ?",
    [afterName],
  );
  const position = Number(after[0]?.position ?? -1) + 1;
  await rawRun("UPDATE stages SET position = position + 1 WHERE pipeline_id = 'pipe_wedding' AND position >= ?", [position]);
  const id = `pipe_wedding_${name.toLowerCase().replace(/[^a-z]+/g, "_")}`;
  await rawRun(
    "INSERT INTO stages (id, pipeline_id, name, position, kind) VALUES (?, 'pipe_wedding', ?, ?, ?)",
    [id, name, position, kind],
  );
}
