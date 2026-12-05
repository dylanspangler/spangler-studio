import { clientDate, clientDetails } from "./dates";
import { reviewLinkFor } from "./reviews";
import { randomBytes } from "node:crypto";
import { agreementSnapshot, type AgreementSnapshot } from "./agreement-snapshot";
import { filmUrl, mediaLinkFields, type DeliveryKind } from "./delivery";
import { packages } from "./content";
import { callsCalendarId, confirmWeddingHold, loadAvailability } from "./calendar";
import { retryCallCalendar, syncCallCalendarSafely } from "./call-calendar-sync";
import { matchDriveFilms } from "./drive";
import {
  atomic,
  type ContactRow,
  type DealRow,
  type StageRow,
  contactName,
  get,
  parseFields,
  parseTags,
  run,
} from "./db";
import { depositCents, formatMoney, parseBudget } from "./money";
import { deliverEmail, followUpDelayMs, mergeTemplate, newId, publicUrl } from "./mail";
import { bufferedCallBounds, formatWhen } from "./booking";
import { validateInvoiceDetails, type InvoiceDetails } from "./invoice-details";
import type { ImportedContact } from "./csv";
import { connectionValue } from "./connections";

const NURTURE_STOP_STAGES = new Set([
  "Appointment Booked",
  "Consultation Complete",
  "Estimate Sent",
  "Contract Sent",
  "Contract Signed",
  "Deposit Paid",
  "Delivered",
  "Cold / Lost",
]);

function now() {
  return new Date().toISOString();
}

export function splitName(full: string) {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  const first = parts.shift() ?? "";
  return { first, last: parts.join(" ") };
}

export async function logActivity(contactId: string, dealId: string | null, type: string, body: string) {
  await run(
    `INSERT INTO activities (id, contact_id, deal_id, type, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [newId(), contactId, dealId, type, body, now()],
  );
}

async function pipelineByKind(kind: string) {
  const pipeline = await get<{ id: string; name: string; kind: string }>(
    "SELECT * FROM pipelines WHERE kind = ?",
    [kind],
  );
  if (!pipeline) throw new Error(`Missing pipeline ${kind}`);
  return pipeline;
}

async function stageByName(pipelineId: string, name: string) {
  const stage = await get<StageRow>("SELECT * FROM stages WHERE pipeline_id = ? AND name = ?", [pipelineId, name]);
  if (!stage) throw new Error(`Missing stage ${name}`);
  return stage;
}

async function firstStage(pipelineId: string) {
  const stage = await get<StageRow>(
    "SELECT * FROM stages WHERE pipeline_id = ? AND kind='open' ORDER BY (name='New Inquiry') DESC,position ASC LIMIT 1",
    [pipelineId],
  );
  if (!stage) throw new Error("Pipeline has no stages");
  return stage;
}

export async function getDeal(id: string) {
  return get<DealRow>("SELECT * FROM deals WHERE id = ?", [id]);
}

export async function getContact(id: string) {
  return get<ContactRow>("SELECT * FROM contacts WHERE id = ?", [id]);
}

async function openDeal(contactId: string, pipelineId: string, wedding?: {date: string; venue: string}) {
  return get<DealRow>(
    `SELECT d.* FROM deals d JOIN stages s ON s.id = d.stage_id
     WHERE d.contact_id = ? AND d.pipeline_id = ? AND s.kind = 'open'
     ${wedding ? "AND d.event_date = ? AND lower(trim(d.venue)) = lower(trim(?))" : ""}
     ORDER BY d.updated_at DESC LIMIT 1`,
    wedding ? [contactId, pipelineId, wedding.date, wedding.venue] : [contactId, pipelineId],
  );
}

export async function moveDeal(dealId: string, stageId: string, reason?: string) {
  const deal = await getDeal(dealId);
  if (!deal) throw new Error("Deal not found");
  const stage = await get<StageRow>("SELECT * FROM stages WHERE id = ?", [stageId]);
  if (!stage || stage.pipeline_id !== deal.pipeline_id) throw new Error("That stage is not on this pipeline");
  await run("UPDATE deals SET stage_id = ?, updated_at = ? WHERE id = ?", [stageId, now(), dealId]);
  await logActivity(deal.contact_id, dealId, "stage", reason || `Moved to ${stage.name}`);
  if (NURTURE_STOP_STAGES.has(stage.name) || stage.kind === "lost") {
    await stopNurture(dealId, `Stopped because the deal is in ${stage.name}.`);
  }
  return stage;
}

export async function stopNurture(dealId: string, detail: string) {
  await run("UPDATE deals SET nurture_stopped = 1, updated_at = ? WHERE id = ?", [now(), dealId]);
  await run(
    `UPDATE automation_jobs SET status = 'cancelled', finished_at = ?, detail = ?
     WHERE deal_id = ? AND workflow = 'inquiry_nurture' AND status = 'pending'`,
    [now(), detail, dealId],
  );
}

async function addTag(contactId: string, tag: string) {
  const contact = await getContact(contactId);
  if (!contact) return;
  const tags = parseTags(contact.tags);
  if (!tags.includes(tag)) tags.push(tag);
  await run("UPDATE contacts SET tags = ?, updated_at = ? WHERE id = ?", [JSON.stringify(tags), now(), contactId]);
}

async function upsertContact(input: {
  fullName: string;
  email: string;
  phone: string;
  company?: string;
  source: string;
  tags: string[];
  fields: Record<string, string>;
}) {
  const email = input.email.trim().toLowerCase();
  const { first, last } = splitName(input.fullName);
  const existing = email
    ? await get<ContactRow>("SELECT * FROM contacts WHERE lower(email) = ?", [email])
    : null;
  if (existing) {
    const tags = Array.from(new Set([...parseTags(existing.tags), ...input.tags]));
    const fields = { ...parseFields(existing.custom_fields), ...input.fields };
    await run(
      `UPDATE contacts SET first_name = ?, last_name = ?, phone = ?, company = ?, source = ?, tags = ?, custom_fields = ?, updated_at = ?
       WHERE id = ?`,
      [
        first || existing.first_name,
        last || existing.last_name,
        input.phone || existing.phone,
        input.company || existing.company,
        input.source || existing.source,
        JSON.stringify(tags),
        JSON.stringify(fields),
        now(),
        existing.id,
      ],
    );
    return (await getContact(existing.id))!;
  }
  const id = newId();
  await run(
    `INSERT INTO contacts (id, first_name, last_name, email, phone, company, source, tags, custom_fields, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      first,
      last,
      email,
      input.phone,
      input.company ?? "",
      input.source,
      JSON.stringify(input.tags),
      JSON.stringify(input.fields),
      now(),
      now(),
    ],
  );
  return (await getContact(id))!;
}

async function ensureQuestionnaire(contactId: string, dealId: string) {
  const existing = await get<{ token: string }>("SELECT token FROM questionnaires WHERE deal_id = ?", [dealId]);
  if (existing) return existing.token;
  const token = newId().replace(/-/g, "");
  await run(
    `INSERT INTO questionnaires (id, contact_id, deal_id, token, answers, created_at) VALUES (?, ?, ?, ?, '{}', ?)`,
    [newId(), contactId, dealId, token, now()],
  );
  return token;
}

export async function templateVars(contact: ContactRow, deal: DealRow | null, extra: Record<string, string> = {}) {
  const mediaClient = deal ? (await get<{ kind: string }>("SELECT kind FROM pipelines WHERE id = ?", [deal.pipeline_id]))?.kind !== "wedding" : false;
  const questionnaire = deal
    ? await get<{ token: string }>("SELECT token FROM questionnaires WHERE deal_id = ?", [deal.id])
    : null;
  const delivery = await get<{ slug: string }>(
    "SELECT slug FROM deliveries WHERE contact_id = ? AND deal_id = ? AND published = 1 ORDER BY created_at DESC LIMIT 1",
    [contact.id, deal?.id ?? null],
  );
  const fields = parseFields(contact.custom_fields);
  const total = deal?.value_cents ?? 0;
  const deposit = deal?.deposit_cents ?? depositCents(total);
  const pkg = packages.find((item) => item.name === deal?.package_name);
  return {
    first_name: contact.first_name || "there",
    last_name: contact.last_name,
    email: contact.email,
    phone: contact.phone,
    couple_names: deal?.title || contactName(contact),
    wedding_date: clientDate(deal ? deal.event_date : fields.wedding_date || ""),
    venue: deal ? deal.venue : fields.venue || "",
    package: deal?.package_name || (mediaClient ? "your project" : "a wedding film package"),
    package_name: deal?.package_name || (mediaClient ? "Your project" : "Wedding film"),
    package_details: pkg ? pkg.items.join(", ") : "the services in your proposal",
    total: total ? formatMoney(total) : "quoted in your proposal",
    deposit: total ? formatMoney(deposit) : "50% of the package",
    balance: total ? formatMoney(Math.max(total - deposit, 0)) : "",
    details: fields.details || "",
    budget: fields.budget || (total ? formatMoney(total) : ""),
    how_found: fields.how_found || contact.source,
    today: new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", dateStyle: "long" }).format(new Date()),
    booking_url: deal ? publicUrl(`/book?lead=${deal.booking_token}`) : publicUrl("/book"),
    questionnaire_url: questionnaire ? publicUrl(`/q/${questionnaire.token}`) : "",
    faq_url: publicUrl("/faq"),
    packages_url: publicUrl("/packages"),
    delivery_url: delivery ? publicUrl(`/d/${delivery.slug}`) : "",
    legal_name: "Spangler Media LLC",
    ...extra,
  };
}

export async function mergedEmailTemplates(contactId: string, project: DealRow | null) {
  const contact = await getContact(contactId);
  if (!contact) return [];
  const deal = project?.contact_id === contactId ? project : null;
  const templates = await (await import("./db")).all<{ name: string; subject: string; body: string }>(
    "SELECT name, subject, body FROM email_templates WHERE category = 'email' OR category IS NULL OR category = '' ORDER BY name",
  );
  const vars = await templateVars(contact, deal);
  return templates.map((template) => ({
    name: template.name,
    subject: mergeTemplate(template.subject, vars),
    body: mergeTemplate(template.body.replaceAll("50% deposit of {{deposit}}", "booking deposit of {{deposit}}"), vars),
  }));
}

export async function sendTemplate(
  key: string,
  contact: ContactRow,
  deal: DealRow | null,
  extra: Record<string, string> = {},
  append = "",
) {
  // Commercial and real-estate clients get the Spangler Media version of a template when one exists.
  const pipeline = deal ? await get<{ kind: string }>("SELECT kind FROM pipelines WHERE id = ?", [deal.pipeline_id]) : null;
  const media = pipeline != null && pipeline.kind !== "wedding";
  const template = (media ? await get<{ subject: string; body: string }>("SELECT subject, body FROM email_templates WHERE key = ?", [`${key}_media`]) : null)
    ?? await get<{ subject: string; body: string }>("SELECT subject, body FROM email_templates WHERE key = ?", [key]);
  if (!template) throw new Error(`Missing email template ${key}`);
  const vars = await templateVars(contact, deal, extra);
  const subject = mergeTemplate(template.subject, vars);
  // REVIEW_LINK in a template becomes the right Google review link: DS Wedding Films or Spangler Media.
  const reviewUrl = template.body.includes("REVIEW_LINK") ? await reviewLinkFor(pipeline?.kind) : "";
  const filled = reviewUrl ? template.body.replaceAll("REVIEW_LINK", reviewUrl) : template.body;
  const body = `${mergeTemplate(filled.replaceAll("50% deposit of {{deposit}}", "booking deposit of {{deposit}}"), vars)}${append}`;
  const to = contact.email;
  let status: "dry_run" | "sent" | "failed" = "failed";
  let providerId: string | null = null;
  let error: string | null = null;
  if (!to) {
    error = "Contact has no email address.";
  } else {
    const result = await deliverEmail(to, subject, body, undefined, { wedding: pipeline?.kind === "wedding" });
    status = result.status;
    providerId = result.providerId;
    error = result.error;
  }
  await run(
    `INSERT INTO email_log (id, contact_id, deal_id, template_key, to_email, subject, body, status, provider_id, error, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newId(), contact.id, deal?.id ?? null, key, to || "(none)", subject, body, status, providerId, error, now()],
  );
  await logActivity(
    contact.id,
    deal?.id ?? null,
    "email",
    status === "dry_run"
      ? `Dry run: “${subject}” was logged and not sent.`
      : status === "sent"
        ? `Sent “${subject}”.`
        : `Email “${subject}” failed. ${error ?? ""}`,
  );
  return { status, subject, error };
}

async function scheduleNurture(deal: DealRow, contactId: string) {
  const steps = ["1", "2", "3", "cold"] as const;
  for (const step of steps) {
    await run(
      `INSERT INTO automation_jobs (id, workflow, step, deal_id, contact_id, run_at, status, detail, created_at)
       VALUES (?, 'inquiry_nurture', ?, ?, ?, ?, 'pending', '', ?)`,
      [newId(), step, deal.id, contactId, new Date(Date.now() + followUpDelayMs(step)).toISOString(), now()],
    );
  }
}

export async function createLead(input: {
  kind: "wedding" | "business" | "realestate";
  fullName: string;
  email: string;
  phone: string;
  company?: string;
  eventDate?: string;
  venue?: string;
  budget?: string;
  details?: string;
  howFound?: string;
  services?: string;
  listingSize?: string;
  silent?: boolean;
}) {
  const kind = input.kind;
  const budget = parseBudget(input.budget);
  const tags = [kind === "realestate" ? "real-estate" : kind, "inquiry"];
  if (input.howFound) tags.push(input.howFound.toLowerCase());
  const contact = await upsertContact({
    fullName: input.fullName,
    email: input.email,
    phone: input.phone,
    company: input.company,
    source: "website",
    tags,
    fields: {
      ...(input.eventDate ? { wedding_date: input.eventDate } : {}),
      ...(input.venue ? { venue: input.venue } : {}),
      ...(input.budget ? { budget: input.budget } : {}),
      ...(input.details ? { details: input.details } : {}),
      ...(input.howFound ? { how_found: input.howFound } : {}),
      ...(input.services ? { services: input.services } : {}),
      ...(input.listingSize ? { listing_size: input.listingSize } : {}),
    },
  });
  const pipeline = await pipelineByKind(kind);
  const existing = await openDeal(contact.id, pipeline.id, kind === "wedding" ? {date: input.eventDate ?? "", venue: input.venue ?? ""} : undefined);
  if (existing) {
    await run(
      `UPDATE deals SET value_cents = ?, package_name = ?, event_date = ?, venue = ?, updated_at = ? WHERE id = ?`,
      [
        budget.cents || existing.value_cents,
        budget.packageName || existing.package_name,
        input.eventDate || existing.event_date,
        input.venue || existing.venue,
        now(),
        existing.id,
      ],
    );
    await logActivity(contact.id, existing.id, "inquiry", "Sent another inquiry. The open deal was updated.");
    if (input.details) {
      await run(`INSERT INTO notes (id, contact_id, body, created_at) VALUES (?, ?, ?, ?)`, [
        newId(),
        contact.id,
        input.details,
        now(),
      ]);
    }
    return { contactId: contact.id, dealId: existing.id, bookingToken: existing.booking_token, created: false };
  }
  const stage = await firstStage(pipeline.id);
  const title =
    kind === "wedding"
      ? `${contactName(contact)} wedding`
      : kind === "realestate"
        ? input.venue || `${contactName(contact)} listing`
        : input.company || `${contactName(contact)} project`;
  const dealId = newId();
  const token = newId().replace(/-/g, "");
  await run(
    `INSERT INTO deals (id, contact_id, pipeline_id, stage_id, title, value_cents, package_name, event_date, venue, booking_token, nurture_stopped, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      dealId,
      contact.id,
      pipeline.id,
      stage.id,
      title,
      budget.cents,
      budget.packageName ?? "",
      input.eventDate ?? "",
      input.venue ?? "",
      token,
      now(),
      now(),
    ],
  );
  if (input.details) {
    await run(`INSERT INTO notes (id, contact_id, body, created_at) VALUES (?, ?, ?, ?)`, [
      newId(),
      contact.id,
      input.details,
      now(),
    ]);
  }
  await logActivity(contact.id, dealId, "inquiry", `New ${pipeline.name} inquiry from the website.`);
  const deal = (await getDeal(dealId))!;
  if (kind === "wedding") {
    await ensureQuestionnaire(contact.id, dealId);
    if (!input.silent && (await workflowEnabled("inquiry_followups"))) {
      await scheduleNurture(deal, contact.id);
      await sendTemplate("inquiry_received", contact, deal);
    }
  } else if (!input.silent && (await workflowEnabled("inquiry_followups"))) {
    // A thank-you so commercial and real-estate clients know the request arrived; a mail problem never loses the inquiry.
    await sendTemplate("inquiry_received", contact, deal).catch(() => null);
  }
  return { contactId: contact.id, dealId, bookingToken: token, created: true };
}

export async function bookConsultation(input: { leadToken?: string; email?: string; fullName?: string; phone?: string; start: string; durationMinutes?:number }) {
  const start = new Date(input.start);
  if (Number.isNaN(start.getTime())) throw new Error("Pick a time from the calendar.");
  const duration=input.durationMinutes ?? (await loadAvailability()).slotMinutes;
  const end = new Date(start.getTime() + duration * 60000);
  const {before, after} = bufferedCallBounds(start, end);
  const clash = await get<{ id: string }>(
    `SELECT id FROM appointments WHERE status = 'booked' AND starts_at < ? AND ends_at > ?`,
    [after, before],
  );
  if (clash) throw new Error("That time was just taken. Pick another.");

  let deal = input.leadToken
    ? await get<DealRow>("SELECT * FROM deals WHERE booking_token = ?", [input.leadToken])
    : null;
  let contact = deal ? await getContact(deal.contact_id) : null;
  if (!deal) {
    const email = (input.email ?? "").trim().toLowerCase();
    if (!input.fullName) throw new Error("A name is required to book without an inquiry link.");
    contact = email ? await get<ContactRow>("SELECT * FROM contacts WHERE lower(email) = ?", [email]) : null;
    if (contact) {
      const pipeline = await pipelineByKind("wedding");
      deal = await openDeal(contact.id, pipeline.id);
    }
    if (!deal) {
      const created = await createLead({
        kind: "wedding",
        fullName: input.fullName || "New couple",
        email,
        phone: input.phone ?? "",
        silent: true,
      });
      deal = await getDeal(created.dealId);
      contact = await getContact(created.contactId);
    }
  }
  if (!deal || !contact) throw new Error("Could not match this booking to a couple.");

  const appointmentId = newId();
  await run(
    `INSERT INTO appointments (id,contact_id,deal_id,starts_at,ends_at,status,created_at,booking_phone,google_calendar_id,calendar_revision)
     SELECT ?,?,?,?,?,'booked',?,?,?,1 WHERE NOT EXISTS (
       SELECT 1 FROM appointments WHERE status='booked' AND starts_at < ? AND ends_at > ?)`,
    [appointmentId,contact.id,deal.id,start.toISOString(),end.toISOString(),now(),input.phone?.trim() || contact.phone,callsCalendarId() || null,after,before],
  );
  if (!await get("SELECT id FROM appointments WHERE id=?", [appointmentId])) throw Error("That time was just taken. Pick another.");
  if (input.phone) {
    await run("UPDATE contacts SET phone=?, updated_at=? WHERE id=? AND trim(phone)=''", [input.phone.trim(), now(), contact.id]);
  }
  await syncCallCalendarSafely(appointmentId);
  const stopFollowUps = await workflowEnabled("stop_on_booking");
  if (stopFollowUps) {
    await stopNurture(deal.id, "Stopped because a consultation was booked.");
  }
  const stage = await get<StageRow>("SELECT * FROM stages WHERE pipeline_id=? AND name=?", [deal.pipeline_id,"Appointment Booked"]);
  await run("UPDATE deals SET stage_id = COALESCE(?, stage_id), nurture_stopped = ?, updated_at = ? WHERE id = ?", [
    stage?.id ?? null,
    stopFollowUps ? 1 : deal.nurture_stopped,
    now(),
    deal.id,
  ]);
  await addTag(contact.id, "appointment-booked");
  await logActivity(contact.id, deal.id, "booking", `Consultation booked for ${formatWhen(start.toISOString())}.`);
  const freshDeal = (await getDeal(deal.id))!;
  const freshContact = (await getContact(contact.id))!;
  if (stopFollowUps && freshContact.email) {
    const portal=await (await import("./project-hub")).projectKey(deal.id);
    await sendTemplate("booking_confirmation", freshContact, freshDeal, {
      appointment_time: formatWhen(start.toISOString()),
    }, "\n\nManage your call: "+publicUrl("/project/"+portal)).catch(() => logActivity(contact.id, deal.id, "booking", "The booking confirmation email could not be sent."));
  }
  return { dealId: deal.id, contactId: contact.id, appointmentId, start: start.toISOString(), end: end.toISOString() };
}

async function finishJob(id: string, status: string, detail: string) {
  await run("UPDATE automation_jobs SET status = ?, detail = ?, finished_at = ? WHERE id = ?", [status, detail, now(), id]);
}

export async function processDueAutomations(asOf = new Date()) {
  await retryCallCalendar().catch(() => null);
  const jobs = await (await import("./db")).all<{
    id: string;
    workflow: string;
    step: string;
    deal_id: string | null;
    contact_id: string | null;
    status: string;
  }>(
    // Jobs of a switched-off workflow stay queued; reading past them keeps them from blocking every other job.
    `SELECT * FROM automation_jobs WHERE status = 'pending' AND run_at <= ? ORDER BY run_at ASC LIMIT 1000`,
    [asOf.toISOString()],
  );
  const results: { id: string; status: string; detail: string }[] = [];
  const enabled = new Map<string, boolean>();
  let ran = 0;
  for (const job of jobs) {
    if (ran >= 50) break;
    try {
      if (!enabled.has(job.workflow)) enabled.set(job.workflow, await workflowEnabled(job.workflow));
      if (!enabled.get(job.workflow)) {
        results.push({ id: job.id, status: "paused", detail: "Workflow is off." });
        continue;
      }
      ran++;
      const detail = await runAutomationJob(job, asOf);
      // "waiting" leaves the job queued so it runs once the blocker (such as a missing review link) is fixed.
      if (detail.status === "waiting") ran--;
      else await finishJob(job.id, detail.status, detail.detail);
      results.push({ id: job.id, ...detail });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Job failed";
      await finishJob(job.id, "failed", message);
      results.push({ id: job.id, status: "failed", detail: message });
    }
  }
  results.push(...(await scanQuestionnaires(asOf)));
  results.push(...(await scanWeddingEnded(asOf)));
  results.push(...await (await import("./client-reminders")).sendClientReminders(asOf));
  return results;
}

export async function workflowEnabled(key: string) {
  const map: Record<string, string> = {
    inquiry_nurture: "inquiry_followups",
    post_consult: "post_consult",
    contract_signed: "contract_signed",
    stop_on_booking: "stop_on_booking",
  };
  const row = await get<{ enabled: number }>("SELECT enabled FROM workflows WHERE key = ?", [map[key] ?? key]);
  if (!row) return true;
  return Number(row.enabled) === 1;
}

export async function setWorkflowEnabled(key: string, enabled: boolean) {
  await run("UPDATE workflows SET enabled = ? WHERE key = ?", [enabled ? 1 : 0, key]);
}

async function runAutomationJob(job: { id: string; workflow: string; step: string; deal_id: string | null; contact_id: string | null }, asOf = new Date()) {
  if (!job.deal_id) return { status: "skipped", detail: "No deal on this job." };
  const deal = await getDeal(job.deal_id);
  const contact = job.contact_id ? await getContact(job.contact_id) : deal ? await getContact(deal.contact_id) : null;
  if (!deal || !contact) return { status: "skipped", detail: "Deal or contact is gone." };
  const stage = await get<StageRow>("SELECT * FROM stages WHERE id = ?", [deal.stage_id]);
  if (job.workflow === "inquiry_nurture") {
    if (deal.nurture_stopped || (stage && NURTURE_STOP_STAGES.has(stage.name))) {
      return { status: "skipped", detail: "Follow-ups already stopped." };
    }
    if (job.step === "cold") {
      const incomplete = await get("SELECT id FROM automation_jobs WHERE workflow='inquiry_nurture' AND deal_id=? AND step IN ('1','2','3') AND status!='done' LIMIT 1", [deal.id]);
      if (incomplete) return { status: "skipped", detail: "Kept open because follow-ups did not finish." };
      const lost = await stageByName(deal.pipeline_id, "Cold / Lost");
      await run("UPDATE deals SET stage_id = ?, nurture_stopped = 1, updated_at = ? WHERE id = ?", [lost.id, now(), deal.id]);
      await addTag(contact.id, "cold");
      await logActivity(contact.id, deal.id, "stage", "Marked Cold / Lost after three follow-ups with no booking.");
      return { status: "done", detail: "Marked Cold / Lost." };
    }
    const key = `inquiry_followup_${job.step}`;
    const sent = await sendTemplate(key, contact, deal);
    if (sent.status === "failed") return { status: "failed", detail: sent.error || "Email delivery failed." };
    if (stage?.name === "New Inquiry") {
      const nurturing = await stageByName(deal.pipeline_id, "Nurturing");
      await run("UPDATE deals SET stage_id = ?, updated_at = ? WHERE id = ?", [nurturing.id, now(), deal.id]);
      await logActivity(contact.id, deal.id, "stage", "Moved to Nurturing.");
    }
    return { status: "done", detail: `Follow-up ${job.step} (${sent.status}).` };
  }
  if (job.workflow === "post_consult") {
    if (job.step === "followup") {
      const accepted = await get<{ id: string }>(
        "SELECT id FROM estimates WHERE deal_id = ? AND status = 'accepted' LIMIT 1",
        [deal.id],
      );
      if (accepted || (stage && ["Contract Sent", "Contract Signed", "Deposit Paid", "Delivered"].includes(stage.name))) {
        return { status: "skipped", detail: "They already accepted the estimate or moved past it." };
      }
      const sent = await sendTemplate("snippet_consult_followup", contact, deal);
      if (sent.status === "failed") return { status: "failed", detail: sent.error || "Email delivery failed." };
      return { status: "done", detail: `Consultation follow-up ${sent.status}.` };
    }
    if (stage?.name !== "Appointment Booked" && stage?.name !== "Estimate Sent") {
      return { status: "skipped", detail: "The deal is no longer waiting on the consultation." };
    }
    const sent = await sendTemplate("post_consult", contact, deal);
    if (sent.status === "failed") return { status: "failed", detail: sent.error || "Email delivery failed." };
    const next = await stageByName(deal.pipeline_id, "Consultation Complete");
    await run("UPDATE deals SET stage_id = ?, updated_at = ? WHERE id = ?", [next.id, now(), deal.id]);
    await logActivity(contact.id, deal.id, "stage", "Moved to Consultation Complete after the follow-up.");
    return { status: "done", detail: `Post-consult email ${sent.status}.` };
  }
  if (job.workflow === "balance_due") {
    return sendThirtyDayNotice(contact, deal, asOf);
  }
  if (job.workflow === "after_delivery") {
    if (stage?.kind === "lost") return { status: "skipped", detail: "The deal is marked lost." };
    const published = await get("SELECT id FROM deliveries WHERE deal_id = ? AND published = 1 LIMIT 1", [deal.id]);
    if (!published) return { status: "skipped", detail: "No published delivery page." };
    const queued = await get<{ run_at: string }>("SELECT run_at FROM automation_jobs WHERE id = ?", [job.id]);
    if (queued && Date.now() - Date.parse(queued.run_at) > 30 * 24 * 60 * 60 * 1000) {
      return { status: "skipped", detail: "More than 30 days late, so it was not sent." };
    }
    const key = job.step === "anniversary" ? "wedding_anniversary" : "delivery_review";
    // Check the email that will actually go out: non-wedding clients get the Spangler Media version when one exists.
    const kind = (await get<{ kind: string }>("SELECT kind FROM pipelines WHERE id = ?", [deal.pipeline_id]))?.kind;
    const template = (kind !== "wedding" ? await get<{ body: string }>("SELECT body FROM email_templates WHERE key = ?", [`${key}_media`]) : null)
      ?? await get<{ body: string }>("SELECT body FROM email_templates WHERE key = ?", [key]);
    if (template?.body.includes("REVIEW_LINK") && !(await reviewLinkFor(kind))) {
      return { status: "waiting", detail: `Waiting for your ${kind === "wedding" ? "DS Wedding Films" : "Spangler Media"} Google review link in Preferences.` };
    }
    const sent = await sendTemplate(key, contact, deal);
    if (sent.status === "failed") return { status: "failed", detail: sent.error || "Email delivery failed." };
    return { status: "done", detail: `${job.step === "anniversary" ? "Anniversary note" : "Review request"} ${sent.status}.` };
  }
  return { status: "skipped", detail: `Unknown workflow ${job.workflow}.` };
}

async function sendThirtyDayNotice(contact: ContactRow, deal: DealRow, asOf = new Date()) {
  const stage = await get<StageRow>("SELECT * FROM stages WHERE id = ?", [deal.stage_id]);
  if (!stage || !["Contract Signed", "Deposit Paid", "Delivered"].includes(stage.name)) {
    return { status: "skipped", detail: "The second payment waits until the agreement is signed." };
  }
  const questionnaireToken = await ensureQuestionnaire(contact.id, deal.id);
  const existing = await get<{ token: string }>(
    "SELECT token FROM invoices WHERE deal_id = ? AND kind = 'balance' ORDER BY created_at DESC LIMIT 1",
    [deal.id],
  );
  const invoice = existing ?? (await createInvoice({
    contactId: contact.id,
    dealId: deal.id,
    kind: "balance",
    dueAt: deal.event_date ? new Date(`${deal.event_date}T12:00:00`).toISOString() : undefined,
  }));
  const sent = await sendTemplate("snippet_questionnaire", contact, deal, {
    questionnaire_url: publicUrl(`/q/${questionnaireToken}`),
    invoice_url: publicUrl(`/pay/${invoice.token}`),
  }, `\n\nThe second payment, the remaining balance, is here:\n${publicUrl(`/pay/${invoice.token}`)}\n`);
  if (sent.status === "failed") return { status: "failed", detail: sent.error || "Email delivery failed." };
  await run("UPDATE questionnaires SET sent_at = COALESCE(sent_at, ?) WHERE deal_id = ?", [asOf.toISOString(), deal.id]);
  return { status: "done", detail: `30-day questionnaire and second payment ${sent.status}.` };
}

async function stageRuleTarget(key: string) {
  const row = await get<{ enabled: number; target_stage: string }>(
    "SELECT enabled, target_stage FROM stage_rules WHERE key = ?",
    [key],
  );
  if (!row || Number(row.enabled) !== 1) return null;
  return row.target_stage;
}

export async function applyStageRule(key: string, dealId: string, reason: string) {
  const target = await stageRuleTarget(key);
  if (!target) return false;
  const deal = await getDeal(dealId);
  if (!deal) return false;
  const stage = await get<StageRow>("SELECT * FROM stages WHERE pipeline_id = ? AND name = ?", [deal.pipeline_id, target]);
  if (!stage || stage.id === deal.stage_id) return false;
  await moveDeal(deal.id, stage.id, reason);
  return true;
}

async function scanQuestionnaires(asOf: Date) {
  const leadRow = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'questionnaire_lead_days'");
  const reminderRow = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'questionnaire_reminder_days'");
  const leadDays = Number(leadRow?.value ?? 30) || 30;
  const reminderDays = Number(reminderRow?.value ?? 7) || 7;
  const rows = await (await import("./db")).all<{
    id: string;
    contact_id: string;
    deal_id: string | null;
    submitted_at: string | null;
    sent_at: string | null;
    reminder_sent_at: string | null;
    event_date: string | null;
  }>(
    `SELECT q.id, q.contact_id, q.deal_id, q.submitted_at, q.sent_at, q.reminder_sent_at, d.event_date
     FROM questionnaires q
     LEFT JOIN deals d ON d.id = q.deal_id
     JOIN stages s ON s.id=d.stage_id
     WHERE s.kind!='lost' AND q.submitted_at IS NULL AND d.event_date IS NOT NULL AND d.event_date != ''`,
  );
  const results: { id: string; status: string; detail: string }[] = [];
  for (const row of rows) {
    const event = new Date(`${row.event_date}T12:00:00`);
    if (Number.isNaN(event.getTime()) || event.getTime() < asOf.getTime()) continue;
    const sendAt = event.getTime() - leadDays * 24 * 60 * 60 * 1000;
    const contact = await getContact(row.contact_id);
    const deal = row.deal_id ? await getDeal(row.deal_id) : null;
    if (!contact || !deal) continue;
    if (!row.sent_at && asOf.getTime() >= sendAt) {
      const sent = await sendTemplate("snippet_questionnaire", contact, deal);
      if (sent.status === "failed") {
        results.push({ id: row.id, status: "failed", detail: sent.error || "Email delivery failed." });
        continue;
      }
      await run("UPDATE questionnaires SET sent_at = ? WHERE id = ?", [asOf.toISOString(), row.id]);
      results.push({ id: row.id, status: "done", detail: `Questionnaire ${sent.status}.` });
      continue;
    }
    if (row.sent_at && !row.reminder_sent_at) {
      const remindAt = new Date(row.sent_at).getTime() + reminderDays * 24 * 60 * 60 * 1000;
      if (asOf.getTime() >= remindAt) {
        const sent = await sendTemplate("snippet_questionnaire", contact, deal);
        if (sent.status === "failed") {
          results.push({ id: row.id, status: "failed", detail: sent.error || "Email delivery failed." });
          continue;
        }
        await run("UPDATE questionnaires SET reminder_sent_at = ? WHERE id = ?", [asOf.toISOString(), row.id]);
        results.push({ id: row.id, status: "done", detail: `Questionnaire reminder ${sent.status}.` });
      }
    }
  }
  return results;
}

async function scanWeddingEnded(asOf: Date) {
  if (!(await stageRuleTarget("wedding_ended"))) return [];
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(asOf);
  const rows = await (await import("./db")).all<{ id: string; contact_id: string; event_date: string; stage: string }>(
    `SELECT d.id, d.contact_id, d.event_date, s.name AS stage
     FROM deals d JOIN stages s ON s.id = d.stage_id
     WHERE d.event_date != '' AND d.event_date < ? AND s.name IN ('Contract Signed', 'Deposit Paid')`,
    [today],
  );
  const results: { id: string; status: string; detail: string }[] = [];
  for (const row of rows) {
    const contact = await getContact(row.contact_id);
    if (contact && parseTags(contact.tags).includes("wedding ended")) continue;
    await addTag(row.contact_id, "wedding ended");
    // The stage stays put: the deal moves to Delivered only when the delivery page is published.
    results.push({ id: row.id, status: "done", detail: "Tagged wedding ended." });
  }
  return results;
}

export async function forceNextFollowUp(dealId: string) {
  const job = await get<{ id: string; workflow: string; step: string; deal_id: string | null; contact_id: string | null }>(
    `SELECT * FROM automation_jobs WHERE deal_id = ? AND workflow = 'inquiry_nurture' AND status = 'pending' ORDER BY run_at ASC LIMIT 1`,
    [dealId],
  );
  if (!job) throw new Error("No follow-up is waiting on this deal.");
  const detail = await runAutomationJob(job);
  await finishJob(job.id, detail.status, detail.detail);
  return detail;
}

function packageDetails(name: string) {
  return packages.find((item) => item.name === name)?.items.join(", ") ?? "the services in your proposal";
}

export async function sendContract(
  dealId: string,
  pricing?: { totalCents?: number; packageName?: string; packageDetails?: string; depositCents?: number },
  estimate?: { id: string; totalCents: number; pricing: { packageName: string; packageDetails: string; depositCents: number; document?: AgreementSnapshot } | null },
) {
  const deal = await getDeal(dealId);
  if (!deal) throw new Error("Deal not found");
  const contact = await getContact(deal.contact_id);
  if (!contact) throw new Error("Contact not found");
  if ((await get<{ kind: string }>("SELECT kind FROM pipelines WHERE id = ?", [deal.pipeline_id]))?.kind === "realestate") {
    throw new Error("Realtors book with a booking invoice and the short service terms. Use Send booking invoice.");
  }
  if (pricing) {
    const total = pricing.totalCents ?? deal.value_cents;
    const deposit = pricing.depositCents ?? depositCents(total);
    if (!Number.isSafeInteger(total) || !Number.isSafeInteger(deposit) || deposit < 1 || deposit > total) {
      throw new Error("The deposit must be greater than zero and no more than the contract total.");
    }
    await run(
      "UPDATE deals SET value_cents = ?, package_name = ?, package_details = ?, deposit_cents = ?, updated_at = ? WHERE id = ?",
      [
        total,
        (pricing.packageName || deal.package_name || "").trim(),
        (pricing.packageDetails || "").trim(),
        deposit,
        now(),
        deal.id,
      ],
    );
  }
  const savedDeal = (await getDeal(deal.id))!;
  const current = estimate?.pricing ? {
    ...savedDeal,
    value_cents: estimate.totalCents,
    package_name: estimate.pricing.packageName,
    package_details: estimate.pricing.packageDetails,
    deposit_cents: estimate.pricing.depositCents,
  } : savedDeal;
  const template = await get<{ body: string }>("SELECT body FROM contract_templates WHERE key = 'wedding'");
  const token = newId().replace(/-/g, "");
  const details = current.package_details || packageDetails(current.package_name);
  const document = estimate?.pricing?.document ?? agreementSnapshot(contact,current,details);
  const vars = await templateVars(contact, current, {
    email: document.clientEmail, phone: document.clientPhone,
    wedding_date: clientDate(document.eventDate), venue: document.venue,
    package_details: details,
    contract_url: publicUrl(`/sign/${token}`),
  });
  const body = mergeTemplate((template?.body || "").replaceAll("50% deposit of {{deposit}}", "booking deposit of {{deposit}}"), vars);
  const createdAt = now();
  const args = [newId(), contact.id, current.id, "Client Service Agreement", body, token, createdAt, JSON.stringify(document)];
  if (estimate) {
    const saved = await atomic([
      {
        sql: `INSERT INTO contracts (id,contact_id,deal_id,title,body,status,token,created_at,snapshot_json,estimate_id)
          SELECT ?,?,?,?,?,'sent',?,?,?,e.id FROM estimates e JOIN deals d ON d.id=e.deal_id
          WHERE e.id=? AND e.status IN ('sent','viewed') AND e.total_cents=? AND (e.pricing_json IS NOT NULL OR e.total_cents=d.value_cents)
            AND e.id=(SELECT id FROM estimates WHERE deal_id=e.deal_id AND status IN ('sent','viewed','accepted')
                      ORDER BY created_at DESC,id DESC LIMIT 1)
          ON CONFLICT(estimate_id) DO NOTHING`,
        args: [...args, estimate.id, estimate.totalCents],
      },
      {
        sql: `UPDATE estimates SET status='accepted', accepted_at=COALESCE(accepted_at,?)
              WHERE id=? AND EXISTS(SELECT 1 FROM contracts WHERE estimate_id=? AND token=?)`,
        args: [createdAt, estimate.id, estimate.id, token],
      },
      ...(estimate.pricing ? [{
        sql: `UPDATE deals SET value_cents=?, package_name=?, package_details=?, deposit_cents=?, updated_at=?
               WHERE id=? AND EXISTS(SELECT 1 FROM contracts WHERE estimate_id=? AND token=?)`,
        args: [current.value_cents, current.package_name, details, current.deposit_cents ?? null, createdAt, current.id, estimate.id, token],
      }] : []),
    ]);
    if (!saved[0].rowsAffected) {
      const existing = await get<{token:string}>("SELECT token FROM contracts WHERE estimate_id=?", [estimate.id]);
      if (existing) return existing;
      throw new Error("This estimate has changed. Ask Dylan for the latest version.");
    }
  } else {
    await run(
      `INSERT INTO contracts (id,contact_id,deal_id,title,body,status,token,created_at,snapshot_json) VALUES (?,?,?,?,?,'sent',?,?,?)`,
      args,
    );
  }
  const stage = await get<StageRow>("SELECT * FROM stages WHERE id = ?", [current.stage_id]);
  if (
    stage &&
    ["New Inquiry", "Nurturing", "Appointment Booked", "Consultation Complete", "Estimate Sent"].includes(stage.name)
  ) {
    const rule = await stageRuleTarget("contract_sent");
    if (rule !== null || !(await get("SELECT key FROM stage_rules WHERE key = 'contract_sent'"))) {
      // Pipelines without a Contract Sent stage use their own equivalent (Real Estate: Quote Sent).
      const sent = await get<StageRow>(
        `SELECT * FROM stages WHERE pipeline_id=? AND name IN (?, 'Contract Sent', 'Quote Sent', 'Proposal Sent')
         ORDER BY CASE name WHEN ? THEN 0 WHEN 'Contract Sent' THEN 1 WHEN 'Quote Sent' THEN 2 ELSE 3 END LIMIT 1`,
        [deal.pipeline_id, rule || "Contract Sent", rule || "Contract Sent"],
      );
      if (sent) await moveDeal(current.id, sent.id, "Contract sent.");
    }
  }
  await stopNurture(current.id, "Stopped because a contract was sent.");
  const depositAmount = current.deposit_cents != null ? current.deposit_cents : depositCents(current.value_cents);
  await sendTemplate("contract_ready", contact, current, {
    contract_url: publicUrl(`/sign/${token}`),
    deposit: formatMoney(depositAmount),
  }).catch(() => logActivity(contact.id, current.id, "contract", "The agreement notification could not be sent."));
  await logActivity(contact.id, current.id, "contract", `${(await get<{ kind: string }>("SELECT kind FROM pipelines WHERE id = ?", [current.pipeline_id]))?.kind === "wedding" ? "Wedding agreement" : "Production agreement"} sent for signature.`);
  return { token };
}

export async function signContract(token: string, signerName: string, ip: string) {
  const contract = await get<{
    id: string;
    contact_id: string;
    deal_id: string | null;
    status: string;
    token: string;
    snapshot_json: string | null;
  }>("SELECT * FROM contracts WHERE token = ?", [token]);
  if (!contract) throw new Error("This agreement link is not valid.");
  if (contract.status === "signed") return { already: true, invoiceToken: await invoiceTokenFor(contract.id) };
  const name = signerName.trim();
  if (name.length < 3 || name.length > 160) throw new Error("Type your full name to sign.");
  if (!["sent","viewed"].includes(contract.status)) throw new Error("This agreement is no longer available to sign.");
  const contact = await getContact(contract.contact_id);
  if (!contact) throw new Error("This agreement is missing its contact.");
  const deal = contract.deal_id ? await getDeal(contract.deal_id) : null;
  const pipeline = deal && await get<{kind:string}>("SELECT kind FROM pipelines WHERE id=?", [deal.pipeline_id]);
  const stage = deal && await get<StageRow>(
    `SELECT * FROM stages WHERE pipeline_id=? AND name=?
       AND NOT EXISTS (SELECT 1 FROM deals d JOIN stages current ON current.id=d.stage_id
                       WHERE d.id=? AND current.kind IN ('won','lost'))`,
    [deal.pipeline_id, pipeline?.kind==="wedding"?"Contract Signed":"Booked", deal.id],
  );
  const snapshot = contract.snapshot_json ? JSON.parse(contract.snapshot_json) as AgreementSnapshot : null;
  const amount = snapshot?.deposit ?? deal?.deposit_cents ?? depositCents(deal?.value_cents ?? 0);
  const existingDeposit = deal
    ? await get<{ id: string; token: string }>(
        "SELECT id, token FROM invoices WHERE deal_id = ? AND kind = 'deposit' AND status != 'paid' AND contract_id IS NULL ORDER BY created_at DESC LIMIT 1",
        [deal.id],
      )
    : null;
  const invoiceToken = existingDeposit?.token ?? newId().replace(/-/g, "");
  const at = now();
  const due = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const statements: Parameters<typeof atomic>[0] = [existingDeposit ? {
    sql: `UPDATE invoices SET contract_id=?, amount_cents=? WHERE id=? AND status!='paid' AND contract_id IS NULL
       AND EXISTS (SELECT 1 FROM contracts WHERE id=? AND status IN ('sent','viewed'))`,
    args: [contract.id, amount, existingDeposit.id, contract.id],
  } : {
    sql: `INSERT INTO invoices (id,contact_id,deal_id,contract_id,title,amount_cents,status,token,due_at,kind,sent_at,created_at)
       SELECT ?,?,?,?,?,?,'sent',?,?,'deposit',?,? FROM contracts WHERE id=? AND status IN ('sent','viewed')`,
    args: [newId(),contract.contact_id,contract.deal_id,contract.id,
      `Booking deposit — ${snapshot?.clientName || deal?.title || contactName(contact)}`,amount,invoiceToken,due,at,at,contract.id],
  }, {
    sql: `UPDATE contracts SET status='signed',signer_name=?,signed_at=?,signer_ip=?
       WHERE id=? AND status IN ('sent','viewed') AND EXISTS(SELECT 1 FROM invoices WHERE contract_id=?)`,
    args: [name,at,ip,contract.id,contract.id],
  }];
  const saved = await atomic(statements);
  if (!saved[1].rowsAffected) {
    const token = await invoiceTokenFor(contract.id);
    if (token) return { already: true, invoiceToken: token };
    throw new Error("The deposit invoice changed. Please retry signing.");
  }
  if (deal) {
    await run(`UPDATE deals SET stage_id=COALESCE(?,stage_id), nurture_stopped=1, updated_at=? WHERE id=?`,
      [stage?.id ?? null, at, deal.id]);
    await run(`UPDATE automation_jobs SET status='cancelled', finished_at=?, detail='Contract signed.'
      WHERE deal_id=? AND status='pending'`, [at, deal.id]);
  }
  if (contact) {
    const questionnaire = deal
      ? await get<{ token: string }>("SELECT token FROM questionnaires WHERE deal_id = ?", [deal.id])
      : null;
    if (await workflowEnabled("contract_signed")) {
      await sendTemplate("contract_signed", contact, deal, {
        invoice_url: publicUrl(`/pay/${invoiceToken}`),
        questionnaire_url: questionnaire ? publicUrl(`/q/${questionnaire.token}`) : "",
        deposit: formatMoney(amount),
      }).catch(() => logActivity(contact.id, deal?.id ?? null, "contract", "The signed agreement notification could not be sent."));
    }
    await logActivity(contact.id, deal?.id ?? null, "contract", `Signed by ${name} from ${ip}.`);
  }
  if (deal && pipeline?.kind === "wedding") {
    const calendar = await confirmWeddingHold({
      couple: deal.title || contactName(contact),
      eventDate: snapshot?.eventDate ?? deal.event_date,
      venue: snapshot?.venue ?? deal.venue,
    }).catch((error: unknown) => ({
      ok: false as const,
      detail: error instanceof Error ? error.message : "Calendar update failed.",
    }));
    await logActivity(contact.id, deal.id, "calendar", calendar.detail);
    const eventDate = snapshot?.eventDate ?? deal.event_date;
    if (eventDate) {
      const event = new Date(`${eventDate}T12:00:00`);
      const runAt = new Date(event.getTime() - 30 * 24 * 60 * 60 * 1000);
      if (Number.isFinite(runAt.getTime())) await run(
        `INSERT INTO automation_jobs (id, workflow, step, deal_id, contact_id, run_at, status, detail, created_at)
         VALUES (?, 'balance_due', '30', ?, ?, ?, 'pending', '', ?)`,
        [newId(), deal.id, contact.id, (runAt.getTime() < Date.now() ? new Date() : runAt).toISOString(), now()],
      );
    }
  }
  return { already: false, invoiceToken };
}

async function invoiceTokenFor(contractId: string) {
  const invoice = await get<{ token: string }>("SELECT token FROM invoices WHERE contract_id = ? ORDER BY created_at DESC LIMIT 1", [contractId]);
  return invoice?.token ?? null;
}

export async function markInvoicePaid(token: string, via: string) {
  const invoice = await get<{ id: string; contact_id: string; deal_id: string | null; status: string; amount_cents: number }>(
    "SELECT * FROM invoices WHERE token = ?",
    [token],
  );
  if (!invoice) throw new Error("Invoice not found");
  if (invoice.status === "paid") return invoice;
  const full=await get<{kind:string}>("SELECT kind FROM invoices WHERE id=?",[invoice.id]);
  const at=now();
  const batch = [
    {sql:`INSERT OR IGNORE INTO activities(id,contact_id,deal_id,type,body,created_at) SELECT ?,?,?, 'payment',?,? WHERE EXISTS(SELECT 1 FROM invoices WHERE id=? AND status!='paid')`,
      args:["payment-"+invoice.id,invoice.contact_id,invoice.deal_id,`Payment of ${formatMoney(invoice.amount_cents)} received (${via}).`,at,invoice.id]},
    {sql:"UPDATE invoices SET status='paid',paid_at=? WHERE id=? AND status!='paid'",args:[at,invoice.id]},
  ];
  if(full?.kind==="deposit"){
    batch.unshift({sql:`UPDATE contacts SET tags=json_insert(COALESCE(NULLIF(tags,''),'[]'),'$[#]','deposit-paid') WHERE id=? AND NOT EXISTS(SELECT 1 FROM json_each(contacts.tags) WHERE value='deposit-paid')`,args:[invoice.contact_id]});
    if(invoice.deal_id) batch.unshift({sql:`UPDATE deals SET stage_id=(SELECT s.id FROM stages s JOIN stage_rules r ON r.target_stage=s.name WHERE s.pipeline_id=deals.pipeline_id AND r.key IN ('deposit_paid','deposit_completed') AND r.enabled=1 ORDER BY CASE r.key WHEN 'deposit_paid' THEN 0 ELSE 1 END LIMIT 1),nurture_stopped=1,updated_at=?
      WHERE id=? AND EXISTS(SELECT 1 FROM invoices WHERE id=? AND status!='paid') AND EXISTS(SELECT 1 FROM stages s JOIN stage_rules r ON r.target_stage=s.name WHERE s.pipeline_id=deals.pipeline_id AND r.key IN ('deposit_paid','deposit_completed') AND r.enabled=1)
      AND NOT EXISTS(SELECT 1 FROM stages WHERE id=deals.stage_id AND name='Delivered')`,args:[at,invoice.deal_id,invoice.id]});
  }
  await atomic(batch);
  if (full?.kind === "deposit" && invoice.deal_id) {
    const deal = await getDeal(invoice.deal_id);
    const pipeline = deal ? await get<{ kind: string }>("SELECT kind FROM pipelines WHERE id = ?", [deal.pipeline_id]) : null;
    const stage = deal ? await get<StageRow>("SELECT * FROM stages WHERE id = ?", [deal.stage_id]) : null;
    if (deal && pipeline?.kind === "realestate" && stage && ["New Inquiry", "Quote Sent", "Contract Sent"].includes(stage.name)) {
      const booked = await get<StageRow>("SELECT * FROM stages WHERE pipeline_id = ? AND name = 'Booked'", [deal.pipeline_id]);
      if (booked) await moveDeal(deal.id, booked.id, "Booking paid.");
    }
  }
  return invoice;
}

export async function startStripeCheckout(token: string, origin: string) {
  const invoice = await get<{ id: string; title: string; amount_cents: number; status: string }>(
    "SELECT * FROM invoices WHERE token = ?",
    [token],
  );
  if (!invoice) throw new Error("Invoice not found");
  if (invoice.status === "paid") return { mode: "paid" as const, url: null };
  if (invoice.status === "cancelled") throw new Error("This invoice was replaced. Use the newest link from your email.");
  const ack = await get<{ ack_required: number; ack_at: string | null }>("SELECT ack_required, ack_at FROM invoices WHERE id = ?", [invoice.id]);
  if (Number(ack?.ack_required) === 1 && !ack?.ack_at) throw new Error("Please read and acknowledge the service terms first.");
  if (!invoice.amount_cents) throw new Error("This invoice has no amount yet. Set the package price on the deal, then send a new agreement.");
  const key = await connectionValue("STRIPE_SECRET_KEY");
  if (!key && process.env.NODE_ENV==="production") throw Error("Online checkout is not connected yet.");
  if (!key) return { mode: "mock" as const, url: null };
  if (key.includes("_live_") && (await connectionValue("STRIPE_ALLOW_LIVE")) !== "1") {
    throw new Error("Live Stripe keys are blocked. Use a test key, or turn on real charges in Connections when you mean to charge real cards.");
  }
  const body = new URLSearchParams({
    mode: "payment",
    success_url: `${origin}/confirmed/${token}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pay/${token}`,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(invoice.amount_cents),
    "line_items[0][price_data][product_data][name]": invoice.title,
    "metadata[invoiceToken]": token,
  });
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const payload = (await response.json()) as { id?: string; url?: string; error?: { message?: string } };
  if (!response.ok || !payload.url) {
    throw new Error(payload.error?.message || "Stripe could not start checkout.");
  }
  await run("UPDATE invoices SET stripe_session_id = ? WHERE token = ?", [payload.id ?? null, token]);
  return { mode: "stripe" as const, url: payload.url };
}

export async function confirmStripeSession(token: string, sessionId: string) {
  const key = await connectionValue("STRIPE_SECRET_KEY");
  if (!key) throw new Error("Stripe is not configured.");
  if (!/^cs_[a-zA-Z0-9_]+$/.test(sessionId)) throw Error("Invalid checkout session.");
  const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  const payload = (await response.json()) as { payment_status?: string; currency?:string; amount_total?:number; livemode?:boolean; metadata?: { invoiceToken?: string } };
  if (!response.ok) throw new Error("Could not confirm the Stripe session.");
  const invoice=await get<{amount_cents:number}>("SELECT amount_cents FROM invoices WHERE token=?",[token]);
  if (!invoice || payload.metadata?.invoiceToken !== token || payload.currency!=="usd" || payload.amount_total!==invoice.amount_cents || (payload.livemode && (await connectionValue("STRIPE_ALLOW_LIVE"))!=="1")) {
    throw new Error("This payment does not match the invoice.");
  }
  if (payload.payment_status === "paid") {
    await markInvoicePaid(token, "Stripe");
    return true;
  }
  return false;
}

export async function saveQuestionnaire(token: string, answers: Record<string, string>) {
  const row = await get<{ id: string; contact_id: string; deal_id: string | null }>(
    "SELECT * FROM questionnaires WHERE token = ?",
    [token],
  );
  if (!row) throw new Error("This questionnaire link is not valid.");
  await run("UPDATE questionnaires SET answers = ?, submitted_at = ? WHERE id = ?", [JSON.stringify(answers), now(), row.id]);
  await logActivity(row.contact_id, row.deal_id, "questionnaire", "Wedding day questionnaire submitted.");
}

/** Queues the After delivery emails: a review request in 14 days and, for a wedding still ahead of its first anniversary, an anniversary note. */
async function scheduleAfterDelivery(dealId: string, contactId: string, weddingDate?: string) {
  const deal = await getDeal(dealId);
  if (!deal) return;
  await run(`UPDATE automation_jobs SET status='cancelled', finished_at=?, detail='Replaced by a newer delivery.'
    WHERE deal_id=? AND workflow='after_delivery' AND status='pending'`, [now(), dealId]);
  const at = now();
  const reviewAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  await run(`INSERT INTO automation_jobs (id, workflow, step, deal_id, contact_id, run_at, status, detail, created_at)
    VALUES (?, 'after_delivery', 'review', ?, ?, ?, 'pending', '', ?)`, [newId(), dealId, contactId, reviewAt, at]);
  const pipeline = await get<{ kind: string }>("SELECT kind FROM pipelines WHERE id = ?", [deal.pipeline_id]);
  const date = deal.event_date || weddingDate || "";
  if (pipeline?.kind !== "wedding" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const [year, month, day] = date.split("-").map(Number);
  const anniversary = new Date(Date.UTC(year + 1, month - 1, day, 14, 0, 0));
  if (anniversary.getUTCMonth() !== month - 1) anniversary.setUTCDate(0); // Feb 29 weddings get Feb 28
  if (anniversary.getTime() <= Date.now()) return;
  await run(`INSERT INTO automation_jobs (id, workflow, step, deal_id, contact_id, run_at, status, detail, created_at)
    VALUES (?, 'after_delivery', 'anniversary', ?, ?, ?, 'pending', '', ?)`, [newId(), dealId, contactId, anniversary.toISOString(), at]);
}

export async function createDelivery(input: {
  contactId: string;
  dealId?: string;
  coupleNames: string;
  weddingDate?: string;
  venue?: string;
  slug: string;
  highlight1080: string;
  highlight4k: string;
  ceremony: string;
  reception: string;
  driveFolder?: string;
  markDelivered?: boolean;
  kind?: DeliveryKind;
  links?: { key: string; url: string }[];
}) {
  const kind: DeliveryKind = input.kind === "realestate" || input.kind === "business" ? input.kind : "wedding";
  const readable = input.slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");
  // The random ending keeps a gallery from being found by guessing the couple's names.
  const slug = readable ? `${readable}-${randomBytes(5).toString("hex")}` : "";
  const contact = await getContact(input.contactId);
  if (!contact || !input.coupleNames.trim()) throw new Error("Choose a client and enter the gallery title.");
  if (input.dealId && (await getDeal(input.dealId))?.contact_id !== input.contactId) throw new Error("Choose a project for this client.");
  if (!slug) throw new Error("Choose a link name, like nora-and-luis.");
  const existing = await get<{ id: string }>("SELECT id FROM deliveries WHERE slug = ?", [slug]);
  if (existing) throw new Error("That link is already used.");
  let highlight1080 = input.highlight1080.trim();
  let highlight4k = input.highlight4k.trim();
  let ceremony = input.ceremony.trim();
  let reception = input.reception.trim();
  let driveNote = "";
  if (input.driveFolder?.trim()) {
    const matched = await matchDriveFilms(input.driveFolder);
    highlight1080 = highlight1080 || matched.highlight1080;
    highlight4k = highlight4k || matched.highlight4k;
    ceremony = ceremony || matched.ceremony;
    reception = reception || matched.reception;
    driveNote = matched.note;
  }
  const fields = mediaLinkFields(kind);
  const mediaLinks = kind === "wedding" ? [] : fields
    .map(field => ({ key: field.key, label: field.label, url: (input.links ?? []).find(link => link.key === field.key)?.url?.trim() ?? "" }))
    .filter(link => link.url);
  if (kind === "wedding") {
    const links = [highlight1080, highlight4k, ceremony, reception];
    if (!links.some(Boolean) || links.some(link => link && !filmUrl(link))) {
      throw new Error("Add at least one valid film link before publishing.");
    }
  } else {
    if (!mediaLinks.length || mediaLinks.some(link => !filmUrl(link.url))) throw new Error("Add at least one valid link before publishing.");
    highlight1080 = highlight4k = ceremony = reception = "";
  }
  await run(
    `INSERT INTO deliveries (id, contact_id, deal_id, slug, couple_names, wedding_date, venue, highlight_1080, highlight_4k, ceremony, reception, published, created_at, kind, links_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    [
      newId(),
      input.contactId,
      input.dealId || null,
      slug,
      input.coupleNames.trim(),
      input.weddingDate ?? "",
      input.venue ?? "",
      highlight1080,
      highlight4k,
      ceremony,
      reception,
      now(),
      kind,
      JSON.stringify(mediaLinks),
    ],
  );
  if (driveNote) await logActivity(input.contactId, input.dealId || null, "delivery", driveNote);
  if (input.dealId) await scheduleAfterDelivery(input.dealId, input.contactId, input.weddingDate);
  const ruleMoves = input.dealId ? await applyStageRule("completed_won", input.dealId, "Delivery page published.") : false;
  if (input.markDelivered && input.dealId && !ruleMoves) {
    const deal = await getDeal(input.dealId);
    if (deal) {
      const stage = await stageByName(deal.pipeline_id, "Delivered");
      await moveDeal(deal.id, stage.id, "Delivery page published.");
    }
  } else {
    await logActivity(input.contactId, input.dealId || null, "delivery", `Delivery page /d/${slug} published.`);
  }
  return slug;
}

export async function importContacts(rows: ImportedContact[]) {
  let created = 0;
  let updated = 0;
  for (const row of rows) {
    const email = row.email.trim().toLowerCase();
    const existing = email ? await get<ContactRow>("SELECT * FROM contacts WHERE lower(email) = ?", [email]) : null;
    if (existing) {
      const tags = Array.from(new Set([...parseTags(existing.tags), ...row.tags]));
      const fields = { ...parseFields(existing.custom_fields), ...row.customFields };
      await run(
        `UPDATE contacts SET first_name = ?, last_name = ?, phone = ?, company = ?, tags = ?, custom_fields = ?, updated_at = ? WHERE id = ?`,
        [
          row.firstName || existing.first_name,
          row.lastName || existing.last_name,
          row.phone || existing.phone,
          row.company || existing.company,
          JSON.stringify(tags),
          JSON.stringify(fields),
          now(),
          existing.id,
        ],
      );
      updated++;
    } else {
      const id = newId();
      await run(
        `INSERT INTO contacts (id, first_name, last_name, email, phone, company, source, tags, custom_fields, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          row.firstName,
          row.lastName,
          email,
          row.phone,
          row.company,
          row.source || "csv-import",
          JSON.stringify(row.tags),
          JSON.stringify(row.customFields),
          now(),
          now(),
        ],
      );
      await logActivity(id, null, "import", "Imported from CSV.");
      created++;
    }
  }
  return { created, updated };
}

export async function updateContactRecord(input: {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  tags: string[];
  fields: Record<string, string>;
}) {
  await run(
    `UPDATE contacts SET first_name = ?, last_name = ?, email = ?, phone = ?, company = ?, tags = ?, custom_fields = ?, updated_at = ? WHERE id = ?`,
    [
      input.firstName.trim(),
      input.lastName.trim(),
      input.email.trim().toLowerCase(),
      input.phone.trim(),
      input.company.trim(),
      JSON.stringify(input.tags),
      JSON.stringify(input.fields),
      now(),
      input.id,
    ],
  );
}

export async function addNote(contactId: string, body: string) {
  const text = body.trim();
  if (!text) throw new Error("Write a note first.");
  await run(`INSERT INTO notes (id, contact_id, body, created_at) VALUES (?, ?, ?, ?)`, [newId(), contactId, text, now()]);
  await logActivity(contactId, null, "note", "Note added.");
}

export async function markContractViewed(token: string) {
  await run(
    "UPDATE contracts SET status = 'viewed', viewed_at = COALESCE(viewed_at, ?) WHERE token = ? AND status = 'sent'",
    [now(), token],
  );
}

export async function createInvoice(input: {
  contactId: string;
  dealId?: string;
  kind: "deposit" | "balance" | "custom";
  amountCents?: number;
  dueAt?: string;
  title?: string;
  status?: "open" | "sent";
  details?: InvoiceDetails;
}) {
  const contact = await getContact(input.contactId);
  if (!contact) throw new Error("Contact not found.");
  const deal = input.dealId ? await getDeal(input.dealId) : await get<DealRow>(
    "SELECT * FROM deals WHERE contact_id = ? ORDER BY updated_at DESC LIMIT 1",
    [input.contactId],
  );
  const total = deal?.value_cents ?? 0;
  const deposit = deal?.deposit_cents != null ? deal.deposit_cents : depositCents(total);
  const amount = input.details ? validateInvoiceDetails(input.details) : input.kind === "custom"
    ? input.amountCents || 0
    : input.kind === "balance"
      ? Math.max(total - deposit, 0)
      : deposit;
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Set a deal value before creating this invoice.");
  const title = input.title?.trim() || (
    input.kind === "balance"
      ? `Balance — ${deal?.title || contactName(contact)}`
      : input.kind === "deposit"
        ? `Booking deposit — ${deal?.title || contactName(contact)}`
        : `Invoice — ${deal?.title || contactName(contact)}`);
  const token = newId().replace(/-/g, "");
  const due = input.dueAt || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const id = newId();
  const status = input.status ?? "sent";
  const createdAt = now();
  await atomic([
    {
      sql: `INSERT INTO invoices (id, contact_id, deal_id, title, amount_cents, status, token, due_at, kind, sent_at, created_at, details_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, contact.id, deal?.id ?? null, title, amount, status, token, due, input.kind,
        status === "sent" ? createdAt : null, createdAt, input.details ? JSON.stringify(input.details) : null],
    },
    {
      sql: "INSERT INTO activities (id, contact_id, deal_id, type, body, created_at) VALUES (?, ?, ?, 'invoice', ?, ?)",
      args: [newId(), contact.id, deal?.id ?? null, `${title} for ${formatMoney(amount)} created.`, createdAt],
    },
  ]);
  return { id, token };
}

/** Realtors skip the signed agreement: one invoice for the full price, paid after they acknowledge the short terms. */
export async function sendRealtorInvoice(dealId: string, pricing: { totalCents: number; packageName: string; packageDetails: string }) {
  const deal = await getDeal(dealId);
  if (!deal) throw new Error("Deal not found");
  const contact = await getContact(deal.contact_id);
  if (!contact) throw new Error("Contact not found");
  if (!Number.isSafeInteger(pricing.totalCents) || pricing.totalCents < 1) throw new Error("Enter the price for this shoot.");
  const open = await get<{ token: string }>(
    "SELECT token FROM invoices WHERE deal_id = ? AND ack_required = 1 AND status != 'paid' AND status != 'cancelled' ORDER BY created_at DESC LIMIT 1",
    [deal.id],
  );
  if (open) await run("UPDATE invoices SET status = 'cancelled' WHERE token = ?", [open.token]);
  const packageName = pricing.packageName.trim() || deal.package_name || "Listing media";
  await run(
    "UPDATE deals SET value_cents = ?, package_name = ?, package_details = ?, deposit_cents = ?, updated_at = ? WHERE id = ?",
    [pricing.totalCents, packageName, pricing.packageDetails.trim(), pricing.totalCents, now(), deal.id],
  );
  const place = deal.venue || deal.title || contactName(contact);
  const invoice = await createInvoice({
    contactId: contact.id,
    dealId: deal.id,
    kind: "deposit",
    amountCents: pricing.totalCents,
    title: `${packageName} — ${place}`,
    dueAt: deal.event_date ? new Date(`${deal.event_date}T12:00:00`).toISOString() : undefined,
  });
  await run("UPDATE invoices SET ack_required = 1 WHERE id = ?", [invoice.id]);
  const stage = await get<StageRow>("SELECT * FROM stages WHERE id = ?", [deal.stage_id]);
  if (stage && ["New Inquiry", "Nurturing", "Appointment Booked", "Consultation Complete"].includes(stage.name)) {
    const quote = await get<StageRow>("SELECT * FROM stages WHERE pipeline_id = ? AND name IN ('Quote Sent', 'Contract Sent') ORDER BY name DESC LIMIT 1", [deal.pipeline_id]);
    if (quote) await moveDeal(deal.id, quote.id, "Booking invoice sent.");
  }
  await stopNurture(deal.id, "Stopped because a booking invoice was sent.");
  const fresh = (await getDeal(deal.id))!;
  await sendTemplate("realtor_invoice", contact, fresh, {
    invoice_url: publicUrl(`/pay/${invoice.token}`),
    total: formatMoney(pricing.totalCents),
    venue: place,
  }).catch(() => logActivity(contact.id, deal.id, "invoice", "The booking invoice email could not be sent."));
  return { invoiceToken: invoice.token };
}

/** Records that the client ticked "I acknowledge" on the pay page, with the exact terms they saw. */
export async function acknowledgeInvoiceTerms(token: string, ip: string, terms: string) {
  const invoice = await get<{ id: string; contact_id: string; deal_id: string | null; ack_at: string | null }>("SELECT id, contact_id, deal_id, ack_at FROM invoices WHERE token = ?", [token]);
  if (!invoice) throw new Error("Invoice not found");
  if (invoice.ack_at) return;
  await run("UPDATE invoices SET ack_at = ?, ack_ip = ?, ack_terms = ? WHERE id = ? AND ack_at IS NULL", [now(), ip, terms, invoice.id]);
  await logActivity(invoice.contact_id, invoice.deal_id, "invoice", `Service terms acknowledged from ${ip}.`);
}

export async function sendEstimate(input: { dealId: string; catalogIds: string[]; notes?: string; depositCents?: number }) {
  const deal = await getDeal(input.dealId);
  if (!deal) throw new Error("Deal not found");
  const contact = await getContact(deal.contact_id);
  if (!contact) throw new Error("Contact not found");
  const ids = input.catalogIds.filter(Boolean);
  if (!ids.length) throw new Error("Pick at least one package or add-on.");
  const items = await (await import("./db")).all<{ id: string; name: string; price_cents: number; kind: string; details: string }>(
    `SELECT id, name, price_cents, kind, details FROM catalog_items WHERE active = 1 AND id IN (${ids.map(() => "?").join(",")})`,
    ids,
  );
  if (!items.length) throw new Error("Those catalog items are not active.");
  const total = items.reduce((sum, item) => sum + item.price_cents, 0);
  const packageItem = items.find((item) => item.kind === "wedding_package") ?? items[0];
  const token = newId().replace(/-/g, "");
  const id = newId();
  const packageName = packageItem?.name ?? deal.package_name;
  const createdAt = now();
  const packageDetails = items.map((item) => clientDetails(item.details) || item.name).filter(Boolean).join("; ");
  const deposit = input.depositCents ?? depositCents(total);
  if (!Number.isSafeInteger(deposit) || deposit < 1 || deposit > total) {
    throw new Error("Enter a booking deposit greater than zero and no more than the estimate total.");
  }
  const document = agreementSnapshot(contact, {
    ...deal, package_name: packageName, value_cents: total, deposit_cents: deposit,
  }, packageDetails);
  const pricing = { packageName, packageDetails, depositCents: deposit, document };
  await atomic([
    {
      sql: `INSERT INTO estimates (id, contact_id, deal_id, token, title, notes, status, total_cents, sent_at, created_at, pricing_json)
            VALUES (?, ?, ?, ?, ?, ?, 'sent', ?, ?, ?, ?)`,
      args: [id, contact.id, deal.id, token, `${packageName} — ${deal.title}`, input.notes?.trim() ?? "", total, createdAt, createdAt, JSON.stringify(pricing)],
    },
    ...items.map((item) => ({
      sql: "INSERT INTO estimate_lines (id, estimate_id, name, amount_cents, quantity, details) VALUES (?, ?, ?, ?, 1, ?)",
      args: [newId(), id, item.name, item.price_cents, item.details ?? ""],
    })),
    {
      sql: "UPDATE deals SET value_cents = ?, package_name = ?, package_details = ?, deposit_cents = ?, updated_at = ? WHERE id = ?",
      args: [total, packageName, packageDetails, deposit, createdAt, deal.id],
    },
  ]);
  const stage = await get<StageRow>("SELECT * FROM stages WHERE id = ?", [deal.stage_id]);
  const estimateStage = await get<StageRow>(
    "SELECT * FROM stages WHERE pipeline_id = ? AND name = 'Estimate Sent'",
    [deal.pipeline_id],
  );
  if (estimateStage && stage && ["New Inquiry", "Nurturing", "Appointment Booked", "Consultation Complete"].includes(stage.name)) {
    await moveDeal(deal.id, estimateStage.id, "Estimate sent.");
  }
  const freshDeal = (await getDeal(deal.id))!;
  const url = publicUrl("/project/"+await (await import("./project-hub")).projectKey(deal.id));
  await sendTemplate("snippet_estimate", contact, freshDeal, { estimate_url: url, total: formatMoney(total), deposit: formatMoney(deposit) });
  if (await workflowEnabled("post_consult")) {
    await run(
      `INSERT INTO automation_jobs (id, workflow, step, deal_id, contact_id, run_at, status, detail, created_at)
       VALUES (?, 'post_consult', 'followup', ?, ?, ?, 'pending', '', ?)`,
      [newId(), deal.id, contact.id, new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), now()],
    );
  }
  await logActivity(contact.id, deal.id, "estimate", `Estimate sent for ${formatMoney(total)}.`);
  return { token, total };
}

export async function acceptEstimate(token: string) {
  const estimate = await get<{
    id: string;
    contact_id: string;
    deal_id: string | null;
    status: string;
    total_cents: number;
    pricing_json: string | null;
    title: string;
  }>("SELECT * FROM estimates WHERE token = ?", [token]);
  if (!estimate) throw new Error("This estimate link is not valid.");
  const estimateDeal = estimate.deal_id ? await getDeal(estimate.deal_id) : null;
  const realtor = estimateDeal ? (await get<{ kind: string }>("SELECT kind FROM pipelines WHERE id = ?", [estimateDeal.pipeline_id]))?.kind === "realestate" : false;
  if (realtor && estimateDeal) {
    if (estimate.status === "accepted") {
      // A second tap can arrive while the first is still creating the invoice: wait briefly for it.
      for (let attempt = 0; attempt < 20; attempt++) {
        const invoice = await get<{ token: string }>("SELECT token FROM invoices WHERE deal_id = ? AND ack_required = 1 AND status != 'cancelled' ORDER BY created_at DESC LIMIT 1", [estimateDeal.id]);
        if (invoice) return { already: true, contractToken: null, invoiceToken: invoice.token };
        await new Promise(resolve => setTimeout(resolve, 150));
      }
      return { already: true, contractToken: null, invoiceToken: null };
    }
    if (!["sent", "viewed"].includes(estimate.status)) throw new Error("This estimate has changed. Ask Dylan for the latest version.");
    const pricing = estimate.pricing_json ? JSON.parse(estimate.pricing_json) as { packageName?: string; packageDetails?: string } : null;
    const claimed = await atomic([{ sql: "UPDATE estimates SET status='accepted', accepted_at=COALESCE(accepted_at,?) WHERE id=? AND status IN ('sent','viewed')", args: [now(), estimate.id] }]);
    if (!claimed[0].rowsAffected) return acceptEstimate(token);
    const { invoiceToken } = await sendRealtorInvoice(estimateDeal.id, {
      totalCents: estimate.total_cents,
      packageName: pricing?.packageName || estimate.title || "Listing media",
      packageDetails: pricing?.packageDetails || "",
    });
    await run(
      `UPDATE automation_jobs SET status = 'cancelled', finished_at = ?, detail = 'Estimate accepted.'
       WHERE deal_id = ? AND workflow = 'post_consult' AND status = 'pending'`,
      [now(), estimateDeal.id],
    );
    await logActivity(estimate.contact_id, estimateDeal.id, "estimate", "Estimate accepted. The booking invoice is ready.");
    return { already: false, contractToken: null, invoiceToken };
  }
  if (estimate.status === "accepted") {
    const contract = estimate.deal_id
      ? await get<{ token: string }>("SELECT token FROM contracts WHERE estimate_id=? OR (estimate_id IS NULL AND deal_id=?) ORDER BY estimate_id IS NULL, created_at DESC LIMIT 1", [estimate.id, estimate.deal_id])
      : null;
    const invoice = contract
      ? await get<{ token: string }>("SELECT i.token FROM invoices i JOIN contracts c ON c.id=i.contract_id WHERE c.token=? AND i.kind='deposit' ORDER BY i.created_at DESC LIMIT 1", [contract.token])
      : null;
    return { already: true, contractToken: contract?.token ?? null, invoiceToken: invoice?.token ?? null };
  }
  if (!estimate.deal_id) throw new Error("This estimate is not attached to a deal.");
  const contract = await sendContract(estimate.deal_id, undefined, { id: estimate.id, totalCents: estimate.total_cents, pricing: estimate.pricing_json ? JSON.parse(estimate.pricing_json) : null });
  await run(
    `UPDATE automation_jobs SET status = 'cancelled', finished_at = ?, detail = 'Estimate accepted.'
     WHERE deal_id = ? AND workflow = 'post_consult' AND status = 'pending'`,
    [now(), estimate.deal_id],
  );
  await logActivity(estimate.contact_id, estimate.deal_id, "estimate", "Estimate accepted. The agreement is ready to sign.");
  return { already: false, contractToken: contract.token, invoiceToken: null };
}

export async function updateDealValue(dealId: string, valueCents: number, packageName: string) {
  await run("UPDATE deals SET value_cents = ?, package_name = ?, updated_at = ? WHERE id = ?", [
    valueCents,
    packageName,
    now(),
    dealId,
  ]);
}
