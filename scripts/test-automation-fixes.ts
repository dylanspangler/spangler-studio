// Checks the sign-in lockout, form limits, the automation queue and the After delivery emails against a throwaway database.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "studio-automation-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
delete process.env.RESEND_API_KEY;
delete process.env.STRIPE_SECRET_KEY;
process.env.ADMIN_PASSWORD = "correct-horse-battery";

async function main() {
  try {
    const { all, get, run } = await import("../src/lib/db");
    const flows = await import("../src/lib/flows");
    const { POST: login } = await import("../src/app/api/admin/login/route");
    const { POST: inquiry } = await import("../src/app/api/inquiries/route");
    const { POST: questionnaire } = await import("../src/app/api/questionnaires/submit/route");
    const json = (url: string, body: unknown, ip: string) => new Request(url, {
      method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body),
    });

    // Sign-in: five wrong passwords lock one address out, even for the right password, and not other addresses.
    const attempt = (password: string, ip: string) => login(json("http://localhost/api/admin/login", { email: "dylan@spanglermediaco.com", password }, ip));
    assert.equal((await attempt("correct-horse-battery", "203.0.113.1")).status, 200);
    for (let i = 0; i < 5; i++) assert.equal((await attempt("wrong", "203.0.113.2")).status, 401);
    assert.equal((await attempt("correct-horse-battery", "203.0.113.2")).status, 429);
    assert.equal((await attempt("correct-horse-battery", "203.0.113.3")).status, 200);

    // Public forms: the eleventh inquiry in an hour from one address is refused.
    const lead = { fullName: "Rate Limit", email: "limit@example.com", phone: "555 010 0000", weddingDate: "2027-09-18", venue: "Test Hall" };
    for (let i = 0; i < 10; i++) assert.notEqual((await inquiry(json("http://localhost/api/inquiries", lead, "198.51.100.7"))).status, 429);
    assert.equal((await inquiry(json("http://localhost/api/inquiries", lead, "198.51.100.7"))).status, 429);
    assert.equal((await questionnaire(json("http://localhost/api/questionnaires/submit", { token: "x", answers: { a: "x".repeat(10_001) } }, "198.51.100.8"))).status, 400);
    assert.equal((await questionnaire(json("http://localhost/api/questionnaires/submit", { token: "x", answers: [] }, "198.51.100.8"))).status, 400);

    // Automation queue: 60 due jobs of a switched-off workflow no longer block a due job behind them.
    const at = new Date().toISOString();
    const old = new Date(Date.now() - 3_600_000).toISOString();
    for (let i = 0; i < 60; i++) {
      await run(`INSERT INTO automation_jobs (id,workflow,step,deal_id,contact_id,run_at,status,detail,created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
        [`paused-${i}`, "after_delivery", "review", null, null, old, "pending", "", at]);
    }
    await run(`INSERT INTO automation_jobs (id,workflow,step,deal_id,contact_id,run_at,status,detail,created_at) VALUES ('behind','balance_due','30',NULL,NULL,?, 'pending','',?)`, [at, at]);
    await flows.processDueAutomations();
    assert.equal((await get<{ status: string }>("SELECT status FROM automation_jobs WHERE id='behind'"))?.status, "skipped");
    assert.equal((await get<{ c: number }>("SELECT COUNT(*) AS c FROM automation_jobs WHERE id LIKE 'paused-%' AND status='pending'"))?.c, 60);
    await run("DELETE FROM automation_jobs WHERE id LIKE 'paused-%'");

    // After delivery: publishing films queues a review request and an anniversary note for an upcoming wedding.
    const wedding = await flows.createLead({ kind: "wedding", fullName: "Avery Stone", email: "avery.stone@example.com", phone: "555 010 1111", eventDate: "2026-10-03", venue: "Mill House", silent: true });
    await flows.createDelivery({ contactId: wedding.contactId, dealId: wedding.dealId, coupleNames: "Avery & Sam", weddingDate: "2026-10-03", slug: "avery-and-sam", highlight1080: "https://example.com/film", highlight4k: "", ceremony: "", reception: "" });
    const jobs = await all<{ id: string; step: string; run_at: string }>("SELECT id, step, run_at FROM automation_jobs WHERE deal_id=? AND workflow='after_delivery' AND status='pending' ORDER BY step", [wedding.dealId]);
    assert.deepEqual(jobs.map(job => job.step), ["anniversary", "review"]);
    assert.equal(jobs[0].run_at.slice(0, 10), "2027-10-03");
    const days = (Date.parse(jobs[1].run_at) - Date.now()) / 86_400_000;
    assert.ok(days > 13.9 && days < 14.1);

    // While off, nothing is sent. Turned on without a review link, the request waits instead of failing.
    const asOf = new Date(Date.now() + 15 * 86_400_000);
    await flows.processDueAutomations(asOf);
    assert.equal((await get<{ status: string }>("SELECT status FROM automation_jobs WHERE id=?", [jobs[1].id]))?.status, "pending");
    await flows.setWorkflowEnabled("after_delivery", true);
    await flows.processDueAutomations(asOf);
    assert.equal((await get<{ status: string }>("SELECT status FROM automation_jobs WHERE id=?", [jobs[1].id]))?.status, "pending");
    await run("UPDATE email_templates SET body=replace(body,'REVIEW_LINK','https://g.page/r/example/review') WHERE key='delivery_review'");
    await flows.processDueAutomations(asOf);
    assert.equal((await get<{ status: string }>("SELECT status FROM automation_jobs WHERE id=?", [jobs[1].id]))?.status, "done");
    const mail = await get<{ subject: string; body: string; status: string }>("SELECT subject, body, status FROM email_log WHERE deal_id=? AND template_key='delivery_review'", [wedding.dealId]);
    assert.equal(mail?.subject, "Thank you, Avery");
    assert.match(mail?.body ?? "", /https:\/\/g\.page\/r\/example\/review/);
    assert.match(mail?.body ?? "", /\/d\/avery-and-sam-[0-9a-f]{10}/);
    assert.equal(mail?.status, "dry_run");

    // A review request switched on more than 30 days late is skipped rather than sent stale.
    await run("UPDATE automation_jobs SET run_at=?, status='pending' WHERE id=?", [new Date(Date.now() - 40 * 86_400_000).toISOString(), jobs[1].id]);
    await flows.processDueAutomations();
    assert.equal((await get<{ status: string }>("SELECT status FROM automation_jobs WHERE id=?", [jobs[1].id]))?.status, "skipped");

    // Payment reminders name the invoice instead of calling every invoice a wedding film payment.
    await run("UPDATE workflows SET enabled=1 WHERE key='client_payment_reminders'");
    const contact = await get<{ id: string }>("SELECT id FROM contacts WHERE email='avery.stone@example.com'");
    await run(`INSERT INTO invoices (id,contact_id,deal_id,title,amount_cents,status,token,due_at,kind,created_at) VALUES ('inv_test',?,?,'Listing shoot — 18 Maple Lane',45000,'sent','pay_test',?,'custom',?)`,
      [contact!.id, wedding.dealId, new Date(Date.now() - 86_400_000).toISOString(), at]);
    await flows.processDueAutomations();
    const reminder = await get<{ subject: string; body: string }>("SELECT subject, body FROM email_log WHERE template_key='client_reminder' AND subject LIKE '%Maple%'");
    assert.equal(reminder?.subject, "Payment reminder: Listing shoot — 18 Maple Lane is past due");
    assert.doesNotMatch(reminder?.body ?? "", /wedding/i);

    console.log("Passed sign-in lockout, inquiry and questionnaire limits, unblocked automation queue, After delivery emails and payment reminder wording.");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exit(1); });
