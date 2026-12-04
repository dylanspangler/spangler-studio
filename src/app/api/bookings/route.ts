import { NextResponse } from "next/server";
import { buildSlots, validCallPhone } from "@/lib/booking";
import { openSlots } from "@/lib/calendar";
import { bookConsultation } from "@/lib/flows";
import { allowAttempt, clientAddress } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!(await allowAttempt(`booking:${clientAddress(request)}`, 10, 60))) {
    return NextResponse.json({ error: "Too many booking attempts from this connection. Please try again in an hour." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as {
    lead?: string;
    email?: string;
    fullName?: string;
    phone?: string;
    start?: string;
  } | null;
  if (typeof body?.start !== "string" || !Number.isFinite(Date.parse(body.start))) {
    return NextResponse.json({ error: "Pick a time." }, { status: 400 });
  }
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const lead = typeof body.lead === "string" ? body.lead : "";
  if (!fullName || fullName.length > 120 || !validCallPhone(phone) || lead.length > 128) {
    return NextResponse.json({ error: "Enter your full name and a phone number where Dylan can reach you." }, { status: 400 });
  }
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return NextResponse.json({ error: "Enter a valid email address or leave it blank." }, { status: 400 });
  }
  try {
    const now = new Date();
    const start = new Date(body.start).toISOString();
    const { rules, taken, busy } = await openSlots(now);
    const valid = buildSlots(now, taken, rules, busy).some(slot => slot.start === start);
    if (!valid) {
      return NextResponse.json({ error: "That time is outside the booking window or already taken." }, { status: 400 });
    }
    const result = await bookConsultation({
      durationMinutes: rules.slotMinutes,
      leadToken: lead,
      email, fullName, phone, start,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not book.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
