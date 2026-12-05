import { NextResponse } from "next/server";
import { createLead } from "@/lib/flows";
import { databaseSetupError } from "@/lib/db";
import { allowAttempt, clientAddress } from "@/lib/rate-limit";
import { couplesReferrals, weddingDateStatus } from "@/lib/wedding-dates";

export async function POST(request: Request) {
  const setup = databaseSetupError();
  if (setup) return NextResponse.json({ error: setup }, { status: 500 });
  if (!(await allowAttempt(`inquiry:${clientAddress(request)}`, 10, 60))) {
    return NextResponse.json({ error: "Too many inquiries from this connection. Please try again in an hour, or email Dylan directly." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Send the inquiry as JSON." }, { status: 400 });
  const kind = body.kind === "business" || body.kind === "realestate" ? body.kind : "wedding";
  const field = (name: string) => typeof body[name] === "string" ? body[name].trim() : "";
  const fullName = field("fullName");
  const email = field("email");
  const phone = field("phone");
  const eventDate = field("weddingDate") || field("shootDate");
  const venue = field("venue");
  const parsed = new Date(eventDate + "T12:00:00Z");
  if (eventDate && (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate) || !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== eventDate)) {
    return NextResponse.json({ error: "Choose a valid event date." }, { status: 400 });
  }
  if (fullName.length < 2) return NextResponse.json({ error: "Add your name." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Add a real email address." }, { status: 400 });
  }
  if (kind === "wedding" && (!eventDate || !venue)) {
    return NextResponse.json({ error: "Wedding date and venue are required." }, { status: 400 });
  }
  if (phone.length < 7) return NextResponse.json({ error: "Add a phone number." }, { status: 400 });
  if (kind === "wedding" && (await weddingDateStatus(eventDate)) === "booked") {
    return NextResponse.json({ error: "Dylan is already booked on that date.", booked: true, referrals: await couplesReferrals() }, { status: 409 });
  }
  try {
    const result = await createLead({
      kind,
      fullName,
      email,
      phone,
      company: field("company"),
      eventDate,
      venue,
      budget: field("budget"),
      details: field("details"),
      howFound: field("howFound"),
      services: field("services"),
      listingSize: field("listingSize"),
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("Inquiry submission failed", error);
    return NextResponse.json({ error: "Could not save the inquiry. Please try again." }, { status: 500 });
  }
}
