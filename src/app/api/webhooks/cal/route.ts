import { NextResponse } from "next/server";
import { bookConsultation } from "@/lib/flows";
import { buildSlots } from "@/lib/booking";
import { openSlots } from "@/lib/calendar";

export async function POST(request: Request) {
  const secret = process.env.CAL_WEBHOOK_SECRET;
  if (secret) {
    const header = request.headers.get("x-webhook-secret") || request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (header !== secret) return NextResponse.json({ error: "Invalid webhook secret." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    startTime?: string;
    payload?: { startTime?: string; attendees?: { email?: string; name?: string }[] };
  } | null;
  const email = body?.email || body?.payload?.attendees?.[0]?.email;
  const start = body?.startTime || body?.payload?.startTime;
  const name = body?.payload?.attendees?.[0]?.name || email || "Cal.com guest";
  if (!email || !start) return NextResponse.json({ error: "Expected an email and startTime." }, { status: 400 });
  const { rules, taken, busy } = await openSlots();
  const iso = new Date(start).toISOString();
  const allowed = buildSlots(new Date(), taken, rules, busy).some((slot) => slot.start === iso);
  if (!allowed) {
    return NextResponse.json({ error: "Start time is outside the studio booking rules." }, { status: 400 });
  }
  const result = await bookConsultation({ email, fullName: name, start: iso });
  return NextResponse.json({ ok: true, ...result });
}
