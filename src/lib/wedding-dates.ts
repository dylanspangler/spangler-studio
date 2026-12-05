// Is a wedding date still open? Checks Dylan's VMD calendar in Google (busy events block a date; holds and
// notes are set to "free" there, so they don't) plus weddings already signed in the studio.
// Only the answer "available" or "booked" ever leaves the server: never event names or other dates.
import { get, run } from "./db";
import { calendarFetch, googleCalendarAuthorized } from "./calendar";

export type DateStatus = "available" | "booked" | "unchecked";
export type Referral = { name: string; website: string; discount: string };
/** A saved referral. Only the ones marked to show are offered to couples. */
export type SavedReferral = Referral & { show: boolean };
export const maxReferrals = 12;

const bookedStages = ["Contract Signed", "Deposit Paid"];
const cache = new Map<string, { status: DateStatus; until: number }>();
let vmdId: string | undefined;

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function easternMidnight(date: string) {
  // Offset for that day in New York (handles summer time).
  const probe = new Date(`${date}T12:00:00Z`);
  const name = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" })
    .formatToParts(probe).find(part => part.type === "timeZoneName")?.value ?? "GMT-5";
  const hours = Number(/GMT([+-]\d+)/.exec(name)?.[1] ?? -5);
  return new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)), -hours));
}

/** The VMD calendar's id: set GOOGLE_WEDDING_DATES_CALENDAR_ID, or it is found by its name, "VMD". */
async function weddingDatesCalendar() {
  const configured = process.env.GOOGLE_WEDDING_DATES_CALENDAR_ID?.trim();
  if (configured) return configured;
  if (vmdId !== undefined) return vmdId || null;
  const response = await calendarFetch("/users/me/calendarList?maxResults=250");
  if (!response?.ok) return null;
  const list = (await response.json()) as { items?: { id: string; summary?: string; summaryOverride?: string }[] };
  const match = list.items?.find(item => [item.summaryOverride, item.summary].some(name => name?.trim().toLowerCase() === "vmd"));
  vmdId = match?.id ?? "";
  return vmdId || null;
}

async function calendarBusy(date: string): Promise<boolean | null> {
  if (!googleCalendarAuthorized()) return null;
  const id = await weddingDatesCalendar();
  if (!id) return null;
  const start = easternMidnight(date);
  const end = new Date(start.getTime() + 24 * 3600_000);
  const response = await calendarFetch("/freeBusy", {
    method: "POST",
    body: JSON.stringify({ timeMin: start.toISOString(), timeMax: end.toISOString(), items: [{ id }] }),
  });
  if (!response?.ok) return null;
  const payload = (await response.json()) as { calendars?: Record<string, { busy?: unknown[]; errors?: unknown[] }> };
  const entry = payload.calendars?.[id];
  if (!entry || entry.errors?.length || !Array.isArray(entry.busy)) return null;
  return entry.busy.length > 0;
}

export async function weddingDateStatus(date: string, now = new Date()): Promise<DateStatus> {
  if (!validDate(date)) return "unchecked";
  const cached = cache.get(date);
  if (cached && cached.until > now.getTime()) return cached.status;
  const signed = await get<{ id: string }>(
    `SELECT d.id FROM deals d JOIN stages s ON s.id = d.stage_id JOIN pipelines p ON p.id = d.pipeline_id
     WHERE p.kind = 'wedding' AND d.event_date = ? AND s.name IN (${bookedStages.map(() => "?").join(",")}) LIMIT 1`,
    [date, ...bookedStages],
  );
  let status: DateStatus;
  if (signed) status = "booked";
  else {
    const busy = await calendarBusy(date).catch(() => null);
    status = busy === null ? "unchecked" : busy ? "booked" : "available";
  }
  cache.set(date, { status, until: now.getTime() + 5 * 60_000 });
  return status;
}

export function clearDateCache() {
  cache.clear();
  vmdId = undefined;
}

export async function loadReferrals(): Promise<SavedReferral[]> {
  const row = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'date_referrals'");
  if (!row) return [];
  try {
    const parsed = JSON.parse(row.value) as Partial<SavedReferral>[];
    return parsed.filter(item => item && item.name?.trim()).slice(0, maxReferrals).map(item => ({
      name: String(item.name), website: String(item.website ?? ""), discount: String(item.discount ?? ""), show: item.show !== false,
    }));
  } catch {
    return [];
  }
}

/** What a couple sees on a booked date: only the referrals marked to show, in the saved order. */
export async function couplesReferrals(): Promise<Referral[]> {
  return (await loadReferrals()).filter(item => item.show).map(({ name, website, discount }) => ({ name, website, discount }));
}

function cleanWebsite(value: string) {
  const text = value.trim();
  if (!text) return "";
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export async function saveReferrals(items: (Referral & { show?: boolean })[]) {
  const clean = items.map(item => ({
    name: item.name.trim().slice(0, 80),
    website: cleanWebsite(item.website).slice(0, 300),
    discount: item.discount.trim().slice(0, 40),
    show: item.show !== false,
  })).filter(item => item.name).slice(0, maxReferrals);
  await run("INSERT INTO settings (key, value) VALUES ('date_referrals', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [JSON.stringify(clean)]);
  return clean;
}
