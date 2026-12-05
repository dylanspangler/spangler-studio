// Booking feedback after the deposit, and Google review links by client type on delivery pages and emails.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "studio-feedback-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
delete process.env.RESEND_API_KEY;
delete process.env.STRIPE_SECRET_KEY;
const DAY = 86_400_000;

async function main() {
  try {
    const { all, get, run } = await import("../src/lib/db");
    const flows = await import("../src/lib/flows");
    const reviews = await import("../src/lib/reviews");
    const { POST: feedback } = await import("../src/app/api/feedback/route");
    const send = (body: object, n = 1) => feedback(new Request("http://studio.test/api/feedback", {
      method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${n}` }, body: JSON.stringify(body) }));
    const future = new Date(Date.now() + 90 * DAY).toISOString().slice(0, 10);

    // ---- Feedback after the deposit ----
    const couple = await flows.createLead({ kind: "wedding", fullName: "Jordan Hale", email: "jordan@example.com", phone: "555 010 3000", eventDate: future, venue: "The Orchard", silent: true });
    const contract = await flows.sendContract(couple.dealId, { totalCents: 400000, depositCents: 200000, packageName: "Signature" });
    const signed = await flows.signContract(contract.token, "Jordan Hale", "203.0.113.9");
    const token = signed.invoiceToken!;
    assert.equal((await send({ token, rating: "good" })).status, 400, "no feedback before the deposit is paid");
    await flows.markInvoicePaid(token, "test");
    assert.equal((await send({ token, rating: "meh" })).status, 400, "only good or not great");
    assert.equal((await send({ token: "nope", rating: "good" })).status, 400, "unknown links are refused");
    assert.equal((await send({ token, rating: "good", comment: "ignored" })).status, 200);
    let row = (await get<{ rating: string; comment: string }>("SELECT rating, comment FROM client_feedback WHERE contact_id=?", [couple.contactId]))!;
    assert.deepEqual({ ...row }, { rating: "good", comment: "" }, "a good answer keeps no comment");
    assert.equal((await send({ token, rating: "bad", comment: "  The agreement link expired once.  " })).status, 200);
    row = (await get<{ rating: string; comment: string }>("SELECT rating, comment FROM client_feedback WHERE contact_id=?", [couple.contactId]))!;
    assert.deepEqual({ ...row }, { rating: "bad", comment: "The agreement link expired once." }, "changing the answer updates the one row");
    assert.equal((await all("SELECT id FROM client_feedback WHERE contact_id=?", [couple.contactId])).length, 1);
    await send({ token, rating: "bad", comment: "The agreement link expired once." });
    const notes = await all<{ body: string }>("SELECT body FROM activities WHERE contact_id=? AND type='feedback' ORDER BY created_at", [couple.contactId]);
    assert.deepEqual(notes.map(note => note.body), ["Booking experience: good.", 'Booking experience: not great. They said: "The agreement link expired once."'], "contact history shows each change once");
    const balance = await flows.createInvoice({ contactId: couple.contactId, dealId: couple.dealId, title: "Balance", amountCents: 1000, kind: "balance" });
    const balanceToken = (balance as { token: string }).token;
    await flows.markInvoicePaid(balanceToken, "test");
    assert.equal((await send({ token: balanceToken, rating: "good" })).status, 400, "only the deposit asks");

    // ---- Review links ----
    assert.equal(reviews.cleanReviewLink("javascript:alert(1)"), "");
    assert.equal(reviews.cleanReviewLink("http://g.page/r/x/review"), "", "plain http is refused");
    await reviews.saveReviewLinks({ wedding: "g.page/r/wedding/review", media: "https://g.page/r/media/review" });
    assert.equal(await reviews.reviewLinkFor("wedding"), "https://g.page/r/wedding/review");
    assert.equal(await reviews.reviewLinkFor("business"), "https://g.page/r/media/review");
    assert.equal(await reviews.reviewLinkFor("realestate"), "https://g.page/r/media/review");

    // The After delivery email uses the right link without editing the template.
    await run("UPDATE workflows SET enabled=1 WHERE key='after_delivery'");
    await flows.createDelivery({ contactId: couple.contactId, dealId: couple.dealId, coupleNames: "Jordan & Casey", weddingDate: future, slug: "jordan-casey", highlight1080: "https://example.com/film", highlight4k: "", ceremony: "", reception: "" });
    const agent = await flows.createLead({ kind: "realestate", fullName: "Morgan Lee", email: "morgan@example.com", phone: "555 010 4000", eventDate: future, venue: "42 Birch Road" });
    await flows.createDelivery({ contactId: agent.contactId, dealId: agent.dealId, coupleNames: "42 Birch Road", slug: "42-birch", highlight1080: "", highlight4k: "", ceremony: "", reception: "", kind: "realestate", markDelivered: true, links: [{ key: "branded", url: "https://drive.google.com/file/d/a" }] });
    const reviewAt = Math.max(...(await all<{ run_at: string }>("SELECT run_at FROM automation_jobs WHERE step='review'")).map(job => Date.parse(job.run_at)));
    await flows.processDueAutomations(new Date(reviewAt + 3600_000));
    const mail = await all<{ deal_id: string; body: string }>("SELECT deal_id, body FROM email_log WHERE template_key='delivery_review'");
    const weddingMail = mail.find(item => item.deal_id === couple.dealId)!;
    const agentMail = mail.find(item => item.deal_id === agent.dealId)!;
    assert.ok(weddingMail.body.includes("https://g.page/r/wedding/review") && !weddingMail.body.includes("REVIEW_LINK"), "wedding email links to DS Wedding Films");
    assert.ok(agentMail.body.includes("https://g.page/r/media/review") && !agentMail.body.includes("REVIEW_LINK"), "realtor email links to Spangler Media");

    console.log("Passed booking feedback (deposit only, one answer per booking, logged once per change) and review links by client type on delivery pages and emails.");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exit(1); });
