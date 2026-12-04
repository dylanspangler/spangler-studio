// Checks the password hashing, the Cal.com webhook secret and unguessable gallery links against a throwaway database.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "studio-security-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
delete process.env.RESEND_API_KEY;
delete process.env.STRIPE_SECRET_KEY;
delete process.env.CAL_WEBHOOK_SECRET;
const env = process.env as Record<string, string | undefined>;

async function main() {
try {
  const { get, run } = await import("../src/lib/db");
  const { hashPassword, passwordMatches } = await import("../src/lib/auth");
  const { createDelivery } = await import("../src/lib/flows");
  const { POST: calWebhook } = await import("../src/app/api/webhooks/cal/route");
  const saved = async () => (await get<{ value: string }>("SELECT value FROM settings WHERE key='admin_password'"))?.value;

  // A changed password is stored hashed and still works.
  await run("INSERT INTO settings (key,value) VALUES ('admin_password',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [await hashPassword("new-password-123")]);
  assert.match(await saved() ?? "", /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.ok(!(await saved())!.includes("new-password-123"));
  assert.equal(await passwordMatches("new-password-123"), true);
  assert.equal(await passwordMatches("new-password-124"), false);
  assert.equal(await passwordMatches(""), false);

  // A password saved in plain text by the old version still logs in once, then is replaced by its hash.
  await run("UPDATE settings SET value='legacy-password' WHERE key='admin_password'");
  assert.equal(await passwordMatches("wrong-password"), false);
  assert.equal(await saved(), "legacy-password");
  assert.equal(await passwordMatches("legacy-password"), true);
  assert.match(await saved() ?? "", /^scrypt\$/);
  assert.equal(await passwordMatches("legacy-password"), true);

  // Galleries get a random ending, and two galleries with the same name do not collide.
  const contactId = "c_security_test";
  await run("INSERT INTO contacts (id,first_name,last_name,email,created_at,updated_at) VALUES (?,?,?,?,?,?)",
    [contactId, "Test", "Couple", "security.test@example.com", new Date().toISOString(), new Date().toISOString()]);
  const gallery = { contactId, coupleNames: "Nora & Luis", slug: "Nora and Luis", highlight1080: "https://example.com/film", highlight4k: "", ceremony: "", reception: "" };
  const first = await createDelivery(gallery);
  const second = await createDelivery(gallery);
  assert.match(first, /^nora-and-luis-[0-9a-f]{10}$/);
  assert.notEqual(first, second);
  await assert.rejects(createDelivery({ ...gallery, slug: "!!!" }), /link name/);

  // The Cal.com webhook checks its secret, and refuses everything in production without one.
  const call = (headers: Record<string, string> = {}) => calWebhook(new Request("http://localhost/api/webhooks/cal", {
    method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify({}),
  }));
  env.CAL_WEBHOOK_SECRET = "a-long-webhook-secret";
  assert.equal((await call()).status, 401);
  assert.equal((await call({ "x-webhook-secret": "a-long-webhook-secreT" })).status, 401);
  assert.equal((await call({ "x-webhook-secret": "a-long-webhook-secret" })).status, 400); // passes the check, then rejects the empty body
  assert.equal((await call({ authorization: "Bearer a-long-webhook-secret" })).status, 400);
  delete env.CAL_WEBHOOK_SECRET;
  env.NODE_ENV = "production";
  assert.equal((await call()).status, 503);
  env.NODE_ENV = "development";
  assert.equal((await call()).status, 400);

  console.log("Passed password hashing, plain-text password upgrade, random gallery links and Cal.com webhook secret checks.");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
}

main().catch(error => { console.error(error); process.exit(1); });
