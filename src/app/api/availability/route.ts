import { NextResponse } from "next/server";
import { buildSlots } from "@/lib/booking";
import { openSlots } from "@/lib/calendar";

export async function GET() {
  try {
  const { settings, rules, taken, busy } = await openSlots();
  const slots = buildSlots(new Date(), taken, rules, busy);
  const days: Record<string, { start: string; label: string }[]> = {};
  const dayFormatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: settings.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  for (const slot of slots) {
    const key = dayFormatter.format(new Date(slot.start));
    days[key] ??= [];
    days[key].push(slot);
  }
  return NextResponse.json({
    timezone: settings.timezone,
    minutes: settings.slotMinutes,
    notice: `${settings.slotMinutes} minutes. At least ${settings.minNoticeHours} hours notice. Open through ${settings.horizonDays} days. ${settings.weekdays.join(", ")}, ${settings.dayStart}–${settings.dayEnd} (${settings.timezone}).`,
    days,
  });
  } catch {return NextResponse.json({error:"Availability is temporarily unavailable. Please try again later."},{status:503});}
}
