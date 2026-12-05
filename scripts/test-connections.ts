// Keys saved on the Connections page: encrypted at rest, the server environment wins, a changed secret
// makes old keys unreadable instead of wrong, and email and Stripe actually use the saved keys.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "studio-connections-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
process.env.SESSION_SECRET = "first-secret-first-secret-first-secret-1";
for (const name of ["RESEND_API_KEY", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_ALLOW_LIVE", "EMAIL_FROM"]) delete process.env[name];

async function main() {
  const realFetch = globalThis.fetch;
  try {
    const { get } = await import("../src/lib/db");
    const c = await import("../src/lib/connections");
    const { deliverEmail } = await import("../src/lib/mail");

    // Encrypted at rest; only the hint comes back.
    await c.saveConnectionValue("RESEND_API_KEY", "  re_test_SECRETVALUE1234  ");
    const raw = (await get<{ value: string }>("SELECT value FROM settings WHERE key = 'connection:RESEND_API_KEY'"))!.value;
    assert.ok(raw.startsWith("v1.") && !raw.includes("SECRETVALUE"), "the database holds only ciphertext");
    assert.equal(await c.connectionValue("RESEND_API_KEY"), "re_test_SECRETVALUE1234", "the saved key is read back, trimmed");
    assert.deepEqual(await c.connectionState("RESEND_API_KEY"), { source: "saved", hint: "…1234" }, "the page sees only the last four characters");
    assert.notEqual(c.encryptValue("same"), c.encryptValue("same"), "each save uses a fresh nonce");

    // Tampering is detected rather than producing a wrong key.
    const parts = raw.split(".");
    const flipped = Buffer.from(parts[3], "base64"); flipped[0] ^= 1;
    assert.equal(c.decryptValue([parts[0], parts[1], parts[2], flipped.toString("base64")].join(".")), null, "a changed ciphertext is rejected");

    // The server environment wins.
    process.env.RESEND_API_KEY = "re_from_vercel_9999";
    assert.equal(await c.connectionValue("RESEND_API_KEY"), "re_from_vercel_9999");
    assert.equal((await c.connectionState("RESEND_API_KEY")).source, "environment");
    delete process.env.RESEND_API_KEY;

    // Email goes out through Resend with the saved key and sender.
    await c.saveConnectionValue("EMAIL_FROM", "Dylan Spangler <dylan@spanglermediaco.com>");
    c.clearConnectionCache();
    let sent: { auth: string; body: { from: string } } | null = null;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url) === "https://api.resend.com/emails") {
        sent = { auth: String((init?.headers as Record<string, string>).Authorization), body: JSON.parse(String(init?.body)) };
        return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
      }
      return realFetch(url, init);
    }) as typeof fetch;
    const result = await deliverEmail("client@example.com", "Hello", "Body");
    assert.equal(result.status, "sent");
    assert.equal(sent!.auth, "Bearer re_test_SECRETVALUE1234", "the saved key is used");
    assert.equal(sent!.body.from, "Dylan Spangler <dylan@spanglermediaco.com>", "the saved sender is used");
    await c.saveConnectionValue("EMAIL_FROM_WEDDING", "DS Wedding Films <weddings@spanglermediaco.com>");
    c.clearConnectionCache();
    await deliverEmail("couple@example.com", "Hello", "Body", undefined, { wedding: true });
    assert.equal(sent!.body.from, "DS Wedding Films <weddings@spanglermediaco.com>", "couples get the wedding sender");
    await deliverEmail("agent@example.com", "Hello", "Body");
    assert.equal(sent!.body.from, "Dylan Spangler <dylan@spanglermediaco.com>", "everyone else gets the main sender");
    globalThis.fetch = realFetch;

    // A new SESSION_SECRET makes old keys unreadable, and email falls back to logging instead of failing oddly.
    process.env.SESSION_SECRET = "second-secret-second-secret-second-sec2";
    c.clearConnectionCache();
    assert.equal((await c.connectionState("RESEND_API_KEY")).source, "unreadable");
    assert.equal(await c.connectionValue("RESEND_API_KEY"), "");
    assert.equal((await deliverEmail("client@example.com", "Hello", "Body")).status, "dry_run");

    // Removing a key deletes the row.
    await c.saveConnectionValue("RESEND_API_KEY", "");
    assert.equal((await c.connectionState("RESEND_API_KEY")).source, "none");
    await assert.rejects(c.saveConnectionValue("DATABASE_URL" as never, "x"), /Unknown connection/, "only the listed services can be saved");

    // Key format checks happen before any network call.
    assert.equal((await c.checkStripeKey("pk_test_123")).ok, false, "a publishable key is refused");
    assert.equal((await c.checkResendKey("sk_test_123", "")).ok, false, "a non-Resend key is refused");

    // Live Stripe keys stay blocked until real charges are turned on.
    process.env.SESSION_SECRET = "first-secret-first-secret-first-secret-1";
    await c.saveConnectionValue("STRIPE_SECRET_KEY", "sk_live_abcdefghijkl");
    const flows = await import("../src/lib/flows");
    const lead = await flows.createLead({ kind: "wedding", fullName: "Jordan Hale", email: "jordan@example.com", phone: "555 010 3000", eventDate: "2027-09-18", venue: "The Orchard", silent: true });
    const contract = await flows.sendContract(lead.dealId, { totalCents: 400000, depositCents: 200000, packageName: "Signature" });
    const signed = await flows.signContract(contract.token, "Jordan Hale", "203.0.113.9");
    await assert.rejects(flows.startStripeCheckout(signed.invoiceToken!, "http://studio.test"), /Live Stripe keys are blocked/);
    await c.saveConnectionValue("STRIPE_ALLOW_LIVE", "1");
    let checkoutAuth = "";
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url) === "https://api.stripe.com/v1/checkout/sessions") {
        checkoutAuth = String((init?.headers as Record<string, string>).Authorization);
        return new Response(JSON.stringify({ id: "cs_test_1", url: "https://checkout.stripe.com/c/1" }), { status: 200 });
      }
      return realFetch(url, init);
    }) as typeof fetch;
    const checkout = await flows.startStripeCheckout(signed.invoiceToken!, "http://studio.test");
    assert.equal(checkout.url, "https://checkout.stripe.com/c/1", "with real charges on, checkout starts");
    assert.equal(checkoutAuth, "Bearer sk_live_abcdefghijkl", "Stripe gets the saved key");
    globalThis.fetch = realFetch;

    console.log("Passed saved connection keys: encrypted at rest, last four only on screen, tamper and secret-change safe, Vercel values win, email and Stripe use saved keys, live charges stay blocked.");
  } finally {
    globalThis.fetch = realFetch;
    rmSync(dir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exit(1); });
