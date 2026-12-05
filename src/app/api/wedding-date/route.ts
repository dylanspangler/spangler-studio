import { NextResponse } from "next/server";
import { allowAttempt, clientAddress } from "@/lib/rate-limit";
import { couplesReferrals, validDate, weddingDateStatus } from "@/lib/wedding-dates";

// Answers only "available", "booked" or "unchecked" for one date. Referrals are sent only for a booked date.
export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("date") ?? "";
  if (!validDate(date)) return NextResponse.json({ error: "Choose a valid date." }, { status: 400 });
  if (!(await allowAttempt(`date-check:${clientAddress(request)}`, 60, 60))) {
    return NextResponse.json({ status: "unchecked" });
  }
  const status = await weddingDateStatus(date);
  return NextResponse.json(status === "booked" ? { status, referrals: await couplesReferrals() } : { status }, {
    headers: { "Cache-Control": "no-store" },
  });
}
