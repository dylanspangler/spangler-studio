// Realtors acknowledge short terms and pay; business clients sign the production agreement;
// every client type gets its own delivery page; a passed wedding date only tags the couple.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "studio-kinds-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
delete process.env.RESEND_API_KEY;
delete process.env.STRIPE_SECRET_KEY;
const DAY = 86_400_000;

async function main() {
  try {
    const { all, get, run } = await import("../src/lib/db");
    const flows = await import("../src/lib/flows");
    const { POST: pay } = await import("../src/app/api/invoices/pay/route");
    const stage = async (dealId: string) => (await get<{ name: string }>("SELECT s.name FROM deals d JOIN stages s ON s.id=d.stage_id WHERE d.id=?", [dealId]))?.name;
    const payRequest = (body: object) => pay(new Request("http://studio.test/api/invoices/pay", {
      method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.7" }, body: JSON.stringify(body),
    }));
    const future = new Date(Date.now() + 40 * DAY).toISOString().slice(0, 10);

    // ---- Realtor: booking invoice, terms, payment ----
    const agent = await flows.createLead({ kind: "realestate", fullName: "Morgan Lee", email: "morgan@example.com", phone: "555 010 4000", eventDate: future, venue: "42 Birch Road" });
    await assert.rejects(flows.sendContract(agent.dealId, { totalCents: 65000 }), /booking invoice/, "realtors never get the wedding contract");
    const { invoiceToken } = await flows.sendRealtorInvoice(agent.dealId, { totalCents: 65000, packageName: "Listing package", packageDetails: "Photos and drone tour" });
    assert.equal(await stage(agent.dealId), "Quote Sent");
    const invoice = (await get<{ amount_cents: number; ack_required: number; title: string }>("SELECT amount_cents, ack_required, title FROM invoices WHERE token=?", [invoiceToken]))!;
    assert.equal(invoice.amount_cents, 65000, "full price on one invoice");
    assert.equal(Number(invoice.ack_required), 1);
    assert.match(invoice.title, /Listing package — 42 Birch Road/);
    const mail = (await get<{ subject: string; body: string }>("SELECT subject, body FROM email_log WHERE deal_id=? AND template_key='realtor_invoice'", [agent.dealId]))!;
    assert.match(mail.subject, /42 Birch Road/);
    assert.ok(mail.body.includes(`/pay/${invoiceToken}`) && !/\{\{|wedding/i.test(mail.body), "invoice email filled in, no wedding words");
    await assert.rejects(flows.startStripeCheckout(invoiceToken, "http://studio.test"), /acknowledge/, "card checkout waits for the terms");
    const refused = await payRequest({ token: invoiceToken, mock: true });
    assert.equal(refused.status, 400, "paying without ticking the box is refused");
    assert.equal((await get<{ status: string }>("SELECT status FROM invoices WHERE token=?", [invoiceToken]))!.status, "sent");
    const paid = await payRequest({ token: invoiceToken, mock: true, acknowledged: true });
    assert.equal(paid.status, 200);
    const after = (await get<{ status: string; ack_at: string; ack_ip: string; ack_terms: string }>("SELECT status, ack_at, ack_ip, ack_terms FROM invoices WHERE token=?", [invoiceToken]))!;
    assert.equal(after.status, "paid");
    assert.ok(after.ack_at && after.ack_ip === "198.51.100.7" && after.ack_terms.includes("Use of the media"), "time, address and the exact terms are saved");
    assert.equal(await stage(agent.dealId), "Booked", "paying books the shoot");

    // A second invoice replaces the first unpaid one.
    const second = await flows.createLead({ kind: "realestate", fullName: "Avery Cole", email: "avery@example.com", phone: "555 010 4100", eventDate: future, venue: "9 Oak Street" });
    const first = await flows.sendRealtorInvoice(second.dealId, { totalCents: 30000, packageName: "Photos", packageDetails: "" });
    await flows.sendRealtorInvoice(second.dealId, { totalCents: 35000, packageName: "Photos and drone", packageDetails: "" });
    assert.equal((await get<{ status: string }>("SELECT status FROM invoices WHERE token=?", [first.invoiceToken]))!.status, "cancelled");
    const stale = await payRequest({ token: first.invoiceToken, acknowledged: true });
    assert.equal(stale.status, 400, "a replaced invoice cannot be paid");

    // Realtor accepting an estimate goes to the pay page, not a contract.
    const estimateAgent = await flows.createLead({ kind: "realestate", fullName: "Jules Park", email: "jules@example.com", phone: "555 010 4200", eventDate: future, venue: "3 Elm Court" });
    const listingItem = (await get<{ id: string; price_cents: number }>("SELECT id, price_cents FROM catalog_items WHERE kind='real_estate' AND active=1 LIMIT 1"))!;
    const estimate = await flows.sendEstimate({ dealId: estimateAgent.dealId, catalogIds: [listingItem.id] });
    const [accepted, again] = await Promise.all([flows.acceptEstimate(estimate.token), flows.acceptEstimate(estimate.token)]);
    assert.equal(accepted.contractToken, null);
    assert.ok(accepted.invoiceToken);
    assert.equal(again.invoiceToken, accepted.invoiceToken, "accepting twice gives the same invoice");
    assert.equal((await all("SELECT id FROM invoices WHERE deal_id=?", [estimateAgent.dealId])).length, 1);
    assert.equal((await all("SELECT id FROM contracts WHERE deal_id=?", [estimateAgent.dealId])).length, 0);
    assert.equal((await get<{ amount_cents: number }>("SELECT amount_cents FROM invoices WHERE token=?", [accepted.invoiceToken!]))!.amount_cents, listingItem.price_cents);

    // ---- Business: short production agreement, signed, deposit ----
    const company = await flows.createLead({ kind: "business", fullName: "Priya Patel", email: "priya@example.com", phone: "555 010 5000", eventDate: future, venue: "Northfield Dental" });
    const contract = await flows.sendContract(company.dealId, { totalCents: 180000, depositCents: 90000, packageName: "Brand video", packageDetails: "Half-day shoot, 90-second film" });
    assert.equal(await stage(company.dealId), "Contract Sent");
    const signed = await flows.signContract(contract.token, "Priya Patel", "203.0.113.4");
    assert.equal(await stage(company.dealId), "Booked");
    assert.equal((await get<{ amount_cents: number }>("SELECT amount_cents FROM invoices WHERE token=?", [signed.invoiceToken!]))!.amount_cents, 90000);
    const businessInvoice = await get<{ ack_required: number }>("SELECT ack_required FROM invoices WHERE token=?", [signed.invoiceToken!]);
    assert.equal(Number(businessInvoice!.ack_required), 0, "a signed client is not asked to tick terms again");

    // ---- Delivery pages for each kind ----
    await assert.rejects(flows.createDelivery({ contactId: agent.contactId, dealId: agent.dealId, coupleNames: "42 Birch Road", slug: "42-birch", highlight1080: "", highlight4k: "", ceremony: "", reception: "", kind: "realestate", links: [] }), /valid link/);
    await assert.rejects(flows.createDelivery({ contactId: agent.contactId, dealId: agent.dealId, coupleNames: "42 Birch Road", slug: "42-birch", highlight1080: "", highlight4k: "", ceremony: "", reception: "", kind: "realestate", links: [{ key: "branded", url: "not a link" }] }), /valid link/);
    const slug = await flows.createDelivery({
      contactId: agent.contactId, dealId: agent.dealId, coupleNames: "42 Birch Road", venue: "42 Birch Road", weddingDate: future, slug: "42-birch-road",
      highlight1080: "https://example.com/ignored", highlight4k: "", ceremony: "", reception: "", kind: "realestate", markDelivered: true,
      links: [{ key: "branded", url: "https://drive.google.com/file/d/a" }, { key: "unbranded", url: "https://drive.google.com/file/d/b" }, { key: "all", url: "https://drive.google.com/drive/folders/c" }, { key: "bogus", url: "https://example.com" }],
    });
    const page = (await get<{ kind: string; links_json: string; highlight_1080: string }>("SELECT kind, links_json, highlight_1080 FROM deliveries WHERE slug=?", [slug]))!;
    assert.equal(page.kind, "realestate");
    assert.deepEqual(JSON.parse(page.links_json).map((link: { key: string; label: string }) => link.label), ["Branded video", "Unbranded video (MLS)", "Download everything"], "only known items, in order, MLS label for realtors");
    assert.equal(page.highlight_1080, "", "wedding film slots stay empty on a listing page");
    assert.equal(await stage(agent.dealId), "Delivered");
    const businessSlug = await flows.createDelivery({ contactId: company.contactId, dealId: company.dealId, coupleNames: "Northfield Dental", slug: "northfield", highlight1080: "", highlight4k: "", ceremony: "", reception: "", kind: "business", markDelivered: true, links: [{ key: "unbranded", url: "https://drive.google.com/file/d/d" }, { key: "social", url: "https://drive.google.com/file/d/e" }] });
    assert.deepEqual(JSON.parse((await get<{ links_json: string }>("SELECT links_json FROM deliveries WHERE slug=?", [businessSlug]))!.links_json).map((link: { label: string }) => link.label), ["Unbranded video", "Vertical cuts for social"]);
    assert.equal(await stage(company.dealId), "Delivered");

    // Business review email: the Spangler Media version, held until the review link is added.
    await run("UPDATE workflows SET enabled=1 WHERE key='after_delivery'");
    const reviewAt = Date.parse((await get<{ run_at: string }>("SELECT run_at FROM automation_jobs WHERE deal_id=? AND step='review'", [company.dealId]))!.run_at);
    assert.ok(!(await get("SELECT id FROM automation_jobs WHERE deal_id=? AND step='anniversary'", [company.dealId])), "no anniversary for a business");
    await flows.processDueAutomations(new Date(reviewAt + 3600_000));
    assert.equal((await all("SELECT id FROM email_log WHERE deal_id=? AND template_key LIKE 'delivery_review%'", [company.dealId])).length, 0, "held while the media template still says REVIEW_LINK");
    await run("UPDATE email_templates SET body=replace(body,'REVIEW_LINK','https://g.page/r/x/review') WHERE key IN ('delivery_review','delivery_review_media')");
    await flows.processDueAutomations(new Date(reviewAt + 7200_000));
    const review = await all<{ subject: string; body: string }>("SELECT subject, body FROM email_log WHERE deal_id=? AND template_key LIKE 'delivery_review%'", [company.dealId]);
    assert.equal(review.length, 1);
    assert.equal(review[0].subject, "Thanks for working with Spangler Media", "the Spangler Media version");
    assert.ok(!/couple|wedding/i.test(review[0].body), "no wedding words to a business");

    // ---- Wedding ended: tag only ----
    const couple = await flows.createLead({ kind: "wedding", fullName: "Jordan Hale", email: "jordan@example.com", phone: "555 010 6000", eventDate: future, venue: "The Orchard", silent: true });
    const signedStage = (await get<{ id: string }>("SELECT s.id FROM stages s JOIN deals d ON d.pipeline_id=s.pipeline_id WHERE d.id=? AND s.name='Deposit Paid'", [couple.dealId]))!;
    await run("UPDATE deals SET stage_id=? WHERE id=?", [signedStage.id, couple.dealId]);
    await flows.processDueAutomations(new Date(Date.now() + 42 * DAY));
    assert.ok((await get<{ tags: string }>("SELECT tags FROM contacts WHERE id=?", [couple.contactId]))!.tags.includes("wedding ended"));
    assert.equal(await stage(couple.dealId), "Deposit Paid", "the couple stays put until the delivery page is sent");

    console.log("Passed realtor terms and payment, realtor estimates, the business agreement, delivery pages for every client type, business review email and the wedding-ended tag.");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exit(1); });
