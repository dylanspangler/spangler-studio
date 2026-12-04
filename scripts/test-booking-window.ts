import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSlots, type SlotRules } from "../src/lib/booking";

async function main() {
  const dir = await mkdtemp(join(tmpdir(),"studio-calendar-qa-"));
  process.env.DATABASE_URL = "file:" + join(dir,"calendar.db");
  process.env.VERCEL = "1";
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("QA offline"); };
  try {
    const { loadAvailability, openSlots } = await import("../src/lib/calendar");
    const { createLead, bookConsultation } = await import("../src/lib/flows");
    const { all, run } = await import("../src/lib/db");
    assert.equal((await loadAvailability()).dayStart,"09:00");
    assert.equal((await loadAvailability()).dayEnd,"20:00");
    const now = new Date("2030-01-01T14:00:00Z");
    const short: SlotRules = {horizonMs: 48 * 3600000};
    const noon = "2030-01-02T17:00:00.000Z";
    const day = buildSlots(now,[noon],short).filter(slot=>slot.start.startsWith("2030-01-02"));
    assert.equal(day[0].start,"2030-01-02T14:00:00.000Z");
    assert.ok(buildSlots(now,[],short).some(slot=>slot.start === "2030-01-03T00:30:00.000Z"));
    assert.ok(!buildSlots(now,[],short).some(slot=>slot.start === "2030-01-03T01:00:00.000Z"));
    assert.ok(!buildSlots(new Date(now.getTime()+1),[],short).some(slot=>slot.start === day[0].start));
    for (const time of ["16:30","17:00","17:30"]) assert.ok(!day.some(slot=>slot.start.includes("T"+time)));
    for (const time of ["16:00","18:00"]) assert.ok(day.some(slot=>slot.start.includes("T"+time)));
    const external = buildSlots(now,[],short,[{start:noon,end:"2030-01-02T17:45:00.000Z"}]);
    assert.ok(!external.some(slot=>slot.start === "2030-01-02T18:00:00.000Z"));
    assert.ok(external.some(slot=>slot.start === "2030-01-02T18:30:00.000Z"));
    const summer = buildSlots(new Date("2030-07-01T13:00:00Z"),[],short);
    assert.equal(summer[0].start,"2030-07-02T13:00:00.000Z");
    const lead = await createLead({kind:"wedding",fullName:"Calendar QA",email:"calendar@example.test",phone:"2025550181",silent:true});
    const race = await Promise.allSettled([noon,"2030-01-02T17:30:00.000Z"].map(start=>
      bookConsultation({leadToken:lead.bookingToken,start,durationMinutes:30})
    ));
    assert.equal(race.filter(result=>result.status === "fulfilled").length,1);
    const [winner] = await all<{id:string;starts_at:string;ends_at:string}>("SELECT id,starts_at,ends_at FROM appointments WHERE status='booked'");
    assert.ok(winner);
    const afterBuffer = new Date(Date.parse(winner.ends_at)+30*60000).toISOString();
    await bookConsultation({leadToken:lead.bookingToken,start:afterBuffer,durationMinutes:30});
    assert.equal((await openSlots(now,winner.id)).taken.includes(winner.starts_at),false);
    await run("UPDATE appointments SET status='cancelled' WHERE id=?", [winner.id]);
    assert.ok(!(await openSlots(now)).taken.includes(winner.starts_at));
    const {GET: availability} = await import("../src/app/api/availability/route");
    const {POST: reserve} = await import("../src/app/api/bookings/route");
    const {POST: manage} = await import("../src/app/api/project/route");
    const {projectKey} = await import("../src/lib/project-hub");
    const schedule = await (await availability()).json() as {days:Record<string,{start:string}[]>};
    const openings = Object.values(schedule.days).find(times=>times.length >= 8)!;
    assert.ok(openings);
    const request = (path:string, body:Record<string,unknown>) => new Request("http://localhost"+path, {method:"POST",body:JSON.stringify(body)});
    const reserveSlot = (start:string) => reserve(request("/api/bookings", {lead:lead.bookingToken,fullName:"Calendar QA",phone:"2025550181",start}));
    const first = await reserveSlot(openings[0].start);
    assert.equal(first.status,200);
    const booking = await first.json();
    assert.equal((await reserveSlot(openings[1].start)).status,400);
    assert.equal((await reserveSlot(openings[4].start)).status,200);
    const token = await projectKey(lead.dealId);
    const move = (start:string) => manage(request("/api/project", {action:"move",token,id:booking.appointmentId,original:booking.start,start}));
    assert.equal((await move(openings[3].start)).status,409);
    assert.equal((await move(openings[1].start)).status,200);
    assert.equal((await move(openings[2].start)).status,409);
    assert.equal((await manage(request("/api/project", {action:"cancel",token,id:booking.appointmentId,original:openings[1].start}))).status,200);
    assert.equal((await reserveSlot(openings[1].start)).status,200);
    console.log("Passed Eastern opening and closing times, exact notice cutoff, summer time, calendar conflict buffers, concurrent adjacent bookings, and cancellation.");
  } finally {
    globalThis.fetch = originalFetch;
    await rm(dir,{recursive:true,force:true});
  }
}
main().catch(error => {console.error(error);process.exitCode=1;});
