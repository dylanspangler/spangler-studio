// Moves the clock through two weddings' lives and checks every automatic email and stage move.
// One couple never books; the other books, signs, pays, gets married and receives their films.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "studio-time-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
delete process.env.RESEND_API_KEY;
delete process.env.STRIPE_SECRET_KEY;
delete process.env.FOLLOWUP_MINUTES;
const DAY = 86_400_000;

async function main() {
  try {
    const { all, get, run } = await import("../src/lib/db");
    const flows = await import("../src/lib/flows");
    const at = (days: number) => new Date(Date.now() + days * DAY);
    const stage = async (dealId: string) => (await get<{ name: string }>("SELECT s.name FROM deals d JOIN stages s ON s.id=d.stage_id WHERE d.id=?", [dealId]))?.name;
    const sent = async (dealId: string) => (await all<{ template_key: string }>("SELECT template_key FROM email_log WHERE deal_id=? ORDER BY created_at", [dealId])).map(row => row.template_key);
    const tick = async (days: number) => { await flows.processDueAutomations(at(days)); await flows.processDueAutomations(at(days)); }; // twice: nothing may send twice

    // ---- A couple who never books ----
    const ghost = await flows.createLead({ kind: "wedding", fullName: "Riley Park", email: "riley.park@example.com", phone: "555 010 2000", eventDate: at(200).toISOString().slice(0, 10), venue: "Lakeside Barn" });
    assert.deepEqual(await sent(ghost.dealId), ["inquiry_received"]);
    await tick(0.5);
    assert.deepEqual(await sent(ghost.dealId), ["inquiry_received"], "nothing before day 1");
    await tick(1.1);
    assert.deepEqual(await sent(ghost.dealId), ["inquiry_received", "inquiry_followup_1"]);
    assert.equal(await stage(ghost.dealId), "Nurturing");
    await tick(3.1);
    assert.deepEqual(await sent(ghost.dealId), ["inquiry_received", "inquiry_followup_1", "inquiry_followup_2"]);
    await tick(7.1);
    await tick(8.1);
    assert.deepEqual(await sent(ghost.dealId), ["inquiry_received", "inquiry_followup_1", "inquiry_followup_2", "inquiry_followup_3"]);
    assert.equal(await stage(ghost.dealId), "Cold / Lost");
    await tick(60);
    assert.equal((await sent(ghost.dealId)).length, 4, "a lost lead gets nothing more");

    // ---- A couple who books, signs, pays and gets married ----
    const wedding = at(120).toISOString().slice(0, 10);
    const couple = await flows.createLead({ kind: "wedding", fullName: "Jordan Hale", email: "jordan.hale@example.com", phone: "555 010 3000", eventDate: wedding, venue: "The Orchard" });
    await tick(0.5);
    const call = new Date(at(2)); call.setUTCHours(15, 0, 0, 0);
    await flows.bookConsultation({ leadToken: couple.bookingToken, fullName: "Jordan Hale", phone: "555 010 3000", start: call.toISOString() });
    assert.equal(await stage(couple.dealId), "Appointment Booked");
    await tick(9);
    assert.ok(!(await sent(couple.dealId)).some(key => key.startsWith("inquiry_followup")), "booking stops the inquiry follow-ups");

    const pkg = await get<{ id: string; price_cents: number }>("SELECT id, price_cents FROM catalog_items WHERE kind='wedding_package' AND active=1 ORDER BY price_cents LIMIT 1");
    const estimate = await flows.sendEstimate({ dealId: couple.dealId, catalogIds: [pkg!.id] });
    assert.equal(await stage(couple.dealId), "Estimate Sent");
    await tick(1);
    assert.ok(!(await sent(couple.dealId)).includes("snippet_consult_followup"), "no estimate nudge before 2 days");
    await tick(2.1);
    assert.equal((await sent(couple.dealId)).filter(key => key === "snippet_consult_followup").length, 1, "one estimate nudge after 2 days");

    const accepted = await flows.acceptEstimate((estimate as { token: string }).token);
    const contractToken = (accepted as { contractToken?: string }).contractToken!;
    assert.ok(contractToken, "accepting creates the agreement");
    const signed = await flows.signContract(contractToken, "Jordan Hale", "203.0.113.9");
    assert.equal(await stage(couple.dealId), "Contract Signed");
    await flows.markInvoicePaid(signed.invoiceToken!, "test");
    assert.equal(await stage(couple.dealId), "Deposit Paid");
    await tick(30);
    assert.ok(!(await sent(couple.dealId)).includes("snippet_questionnaire"), "nothing 90 days out");

    // 30 days before: the questionnaire and the second payment, once.
    await tick(91);
    const balance = await get<{ token: string; amount_cents: number; due_at: string }>("SELECT token, amount_cents, due_at FROM invoices WHERE deal_id=? AND kind='balance'", [couple.dealId]);
    assert.ok(balance, "balance invoice created 30 days out");
    assert.equal(balance!.amount_cents, pkg!.price_cents - Math.round(pkg!.price_cents / 2), "balance is the total less the deposit");
    assert.equal((await sent(couple.dealId)).filter(key => key === "snippet_questionnaire").length, 1, "questionnaire + balance email once");

    // A week later with no questionnaire: one reminder.
    await tick(98.5);
    assert.equal((await sent(couple.dealId)).filter(key => key === "snippet_questionnaire").length, 2, "one questionnaire reminder");
    await tick(105);
    assert.equal((await sent(couple.dealId)).filter(key => key === "snippet_questionnaire").length, 2, "only one reminder");

    // Payment reminders (switched on): before the due date, and once after if still unpaid.
    await run("UPDATE workflows SET enabled=1 WHERE key='client_payment_reminders'");
    const due = Date.parse(balance!.due_at);
    await flows.processDueAutomations(new Date(due - 2 * DAY));
    await flows.processDueAutomations(new Date(due - 1 * DAY));
    await flows.processDueAutomations(new Date(due + 2 * DAY));
    await flows.processDueAutomations(new Date(due + 3 * DAY));
    const reminders = await all<{ subject: string }>("SELECT subject FROM email_log WHERE deal_id=? AND template_key='client_reminder' ORDER BY created_at", [couple.dealId]);
    assert.deepEqual(reminders.map(row => row.subject.split(":")[0]), ["Upcoming payment", "Payment reminder"], "one before due, one after");
    await flows.markInvoicePaid(balance!.token, "test");
    await flows.processDueAutomations(new Date(due + 5 * DAY));
    assert.equal((await all("SELECT id FROM email_log WHERE deal_id=? AND template_key='client_reminder'", [couple.dealId])).length, 2, "no reminder once paid");

    // After the wedding: tagged, then films published and the After delivery emails queued.
    await tick(121);
    const tags = (await get<{ tags: string }>("SELECT tags FROM contacts WHERE id=?", [couple.contactId]))!.tags;
    assert.ok(tags.includes("wedding ended"), "tagged wedding ended");
    await flows.createDelivery({ contactId: couple.contactId, dealId: couple.dealId, coupleNames: "Jordan & Casey", weddingDate: wedding, slug: "jordan-and-casey", highlight1080: "https://example.com/film", highlight4k: "", ceremony: "", reception: "" });
    assert.equal(await stage(couple.dealId), "Delivered");
    const after = await all<{ step: string }>("SELECT step FROM automation_jobs WHERE deal_id=? AND workflow='after_delivery' AND status='pending' ORDER BY step", [couple.dealId]);
    assert.deepEqual(after.map(job => job.step), ["anniversary", "review"]);
    const reviewJob = (await get<{ run_at: string }>("SELECT run_at FROM automation_jobs WHERE deal_id=? AND step='review'", [couple.dealId]))!;
    const reviewAt = Date.parse(reviewJob.run_at);
    await run("UPDATE workflows SET enabled=1 WHERE key='after_delivery'");
    await flows.processDueAutomations(new Date(reviewAt - DAY));
    await flows.processDueAutomations(new Date(reviewAt + DAY));
    assert.ok(!(await sent(couple.dealId)).includes("delivery_review"), "review email waits while the template still says REVIEW_LINK");
    await run("UPDATE email_templates SET body=replace(body,'REVIEW_LINK','https://g.page/r/example/review') WHERE key='delivery_review'");
    await flows.processDueAutomations(new Date(reviewAt + 2 * DAY));
    await flows.processDueAutomations(new Date(reviewAt + 3 * DAY));
    const review = await all<{ body: string }>("SELECT body FROM email_log WHERE deal_id=? AND template_key='delivery_review'", [couple.dealId]);
    assert.equal(review.length, 1, "review email once, after the link is added");
    assert.ok(review[0].body.includes("https://g.page/r/example/review") && !/\{\{/.test(review[0].body), "review email filled in");
    const anniversary = (await get<{ run_at: string }>("SELECT run_at FROM automation_jobs WHERE deal_id=? AND step='anniversary'", [couple.dealId]))!;
    assert.ok(anniversary.run_at.startsWith(String(Number(wedding.slice(0, 4)) + 1) + wedding.slice(4)), `anniversary on the date a year later (${anniversary.run_at})`);
    await flows.processDueAutomations(new Date(Date.parse(anniversary.run_at) + 3600_000));
    await flows.processDueAutomations(new Date(Date.parse(anniversary.run_at) + 7200_000));
    assert.equal((await sent(couple.dealId)).filter(key => key === "wedding_anniversary").length, 1, "anniversary note once");

    const failures = await all<{ workflow: string; detail: string }>("SELECT workflow, detail FROM automation_jobs WHERE status='failed'");
    assert.deepEqual(failures, [], "no automation failed");
    console.log("Passed a never-booked lead through Cold / Lost and a booked wedding from inquiry to delivery, with every automatic email sent once and on time.");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exit(1); });
