// Booked wedding dates: the VMD calendar and signed weddings block a date, couples see only open/booked,
// a booked date cannot be inquired about, and the ticked referrals come back instead.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "studio-dates-"));
process.env.DATABASE_URL = `file:${path.join(dir, "test.db")}`;
delete process.env.RESEND_API_KEY;
delete process.env.STRIPE_SECRET_KEY;
delete process.env.GOOGLE_CALENDAR_ACCESS_TOKEN;
delete process.env.GOOGLE_WEDDING_DATES_CALENDAR_ID;

async function main() {
  try {
    const { get, run } = await import("../src/lib/db");
    const flows = await import("../src/lib/flows");
    const dates = await import("../src/lib/wedding-dates");
    const { POST: inquire } = await import("../src/app/api/inquiries/route");
    const { GET: check } = await import("../src/app/api/wedding-date/route");
    const ask = async (date: string) => (await (await check(new Request(`http://studio.test/api/wedding-date?date=${date}`, { headers: { "x-forwarded-for": "198.51.100.20" } }))).json());
    const send = (date: string, n: number) => inquire(new Request("http://studio.test/api/inquiries", {
      method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${30 + n}` },
      body: JSON.stringify({ kind: "wedding", fullName: "Avery Lane", email: `avery${n}@example.com`, phone: "555 010 7000", weddingDate: date, venue: "The Mill" }),
    }));

    await dates.saveReferrals([
      { name: "  Northlight Films ", website: "northlight.example", discount: "10%" },
      { name: "Harbor Wedding Co.", website: "javascript:alert(1)", discount: "$250" },
      { name: "Paused Films", website: "paused.example", discount: "5%", show: false },
      { name: "   ", website: "blank.example", discount: "" },
    ]);
    assert.equal((await dates.loadReferrals()).length, 3, "every named referral is kept, blank rows dropped");
    await dates.saveReferrals(Array.from({ length: 20 }, (_, i) => ({ name: `Extra ${i}`, website: "", discount: "" })));
    assert.equal((await dates.loadReferrals()).length, dates.maxReferrals, "saving stops at the cap");
    await dates.saveReferrals([
      { name: "  Northlight Films ", website: "northlight.example", discount: "10%" },
      { name: "Harbor Wedding Co.", website: "javascript:alert(1)", discount: "$250" },
      { name: "Paused Films", website: "paused.example", discount: "5%", show: false },
      { name: "A third one", website: "", discount: "" },
    ]);
    const referrals = await dates.couplesReferrals();
    assert.deepEqual(referrals, [
      { name: "Northlight Films", website: "https://northlight.example/", discount: "10%" },
      { name: "Harbor Wedding Co.", website: "", discount: "$250" },
      { name: "A third one", website: "", discount: "" },
    ], "couples see only ticked referrals, in order, trimmed, unsafe links dropped");

    // Without Google: only signed weddings block a date.
    const signed = await flows.createLead({ kind: "wedding", fullName: "Jordan Hale", email: "jordan@example.com", phone: "555 010 3000", eventDate: "2027-06-12", venue: "The Orchard", silent: true });
    const deposit = (await get<{ id: string }>("SELECT s.id FROM stages s JOIN deals d ON d.pipeline_id=s.pipeline_id WHERE d.id=? AND s.name='Deposit Paid'", [signed.dealId]))!;
    await run("UPDATE deals SET stage_id=? WHERE id=?", [deposit.id, signed.dealId]);
    dates.clearDateCache();
    assert.deepEqual(await ask("2027-06-12"), { status: "booked", referrals }, "a signed wedding blocks the date and sends the referrals");
    assert.deepEqual(await ask("2027-06-19"), { status: "unchecked" }, "with no calendar, other dates are not claimed open");
    const blocked = await send("2027-06-12", 1);
    assert.equal(blocked.status, 409);
    const body = await blocked.json();
    assert.ok(body.booked && body.referrals.length === 3 && !body.referrals.some((item: { name: string }) => item.name === "Paused Films"), "the inquiry is refused with the ticked referrals only");
    assert.ok(!(await get("SELECT id FROM contacts WHERE email='avery1@example.com'")), "no lead is created for a booked date");
    assert.equal((await send("2027-06-19", 2)).status, 200, "an unchecked date still goes through");

    // With Google: the VMD calendar, found by its name, decides. Holds marked Free come back as not busy.
    process.env.GOOGLE_CALENDAR_ACCESS_TOKEN = "test-token";
    const realFetch = globalThis.fetch;
    const calls: string[] = [];
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.startsWith("https://www.googleapis.com/calendar/v3")) return realFetch(input, init);
      calls.push(url.replace("https://www.googleapis.com/calendar/v3", ""));
      if (url.includes("/calendarList")) return Response.json({ items: [{ id: "main@example.com", summary: "Dylan" }, { id: "vmd123@group.calendar.google.com", summary: "VMD" }] });
      const asked = JSON.parse(String(init?.body));
      assert.deepEqual(asked.items, [{ id: "vmd123@group.calendar.google.com" }], "only the VMD calendar is asked");
      const busy = asked.timeMin.startsWith("2027-07-10") ? [{ start: asked.timeMin, end: asked.timeMax }] : [];
      return Response.json({ calendars: { "vmd123@group.calendar.google.com": { busy } } });
    }) as typeof fetch;
    dates.clearDateCache();
    assert.equal((await ask("2027-07-10")).status, "booked", "a busy VMD event blocks the day");
    assert.deepEqual(await ask("2027-07-17"), { status: "available" }, "a free day is open, and nothing else is sent");
    const freeBusy = calls.filter(call => call === "/freeBusy").length;
    await ask("2027-07-17");
    assert.equal(calls.filter(call => call === "/freeBusy").length, freeBusy, "answers are cached for a few minutes");
    assert.equal((await send("2027-07-10", 3)).status, 409, "the server refuses a booked date even if the page skipped the check");

    // Eastern day boundaries in winter and summer.
    const asked: string[] = [];
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.endsWith("/freeBusy")) { const b = JSON.parse(String(init?.body)); asked.push(`${b.timeMin}|${b.timeMax}`); return Response.json({ calendars: { [b.items[0].id]: { busy: [] } } }); }
      return Response.json({ items: [{ id: "vmd", summary: "VMD" }] });
    }) as typeof fetch;
    dates.clearDateCache();
    await dates.weddingDateStatus("2027-01-16");
    await dates.weddingDateStatus("2027-07-24");
    assert.deepEqual(asked, ["2027-01-16T05:00:00.000Z|2027-01-17T05:00:00.000Z", "2027-07-24T04:00:00.000Z|2027-07-25T04:00:00.000Z"]);
    globalThis.fetch = realFetch;

    console.log("Passed booked wedding dates: signed weddings and the VMD calendar block a date, couples see only open or booked, booked inquiries are refused with the ticked, safe referrals.");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exit(1); });
