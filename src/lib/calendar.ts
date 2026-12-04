import { CALL_BUFFER_MS, BOOKING_TZ, type BusyRange, type SlotRules, MIN_NOTICE_MS, MAX_HORIZON_MS, SLOT_MINUTES, DAY_START_MINUTES, DAY_END_MINUTES } from "./booking";
import { get, all } from "./db";

export type AvailabilitySettings = {
  timezone: string;
  slotMinutes: number;
  minNoticeHours: number;
  horizonDays: number;
  dayStart: string;
  dayEnd: string;
  weekdays: string[];
};

export const DEFAULT_AVAILABILITY: AvailabilitySettings = {
  timezone: BOOKING_TZ,
  slotMinutes: SLOT_MINUTES,
  minNoticeHours: 24,
  horizonDays: 21,
  dayStart: "09:00",
  dayEnd: "20:00",
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

function minutes(value: string, fallback: number) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return fallback;
  return Number(match[1]) * 60 + Number(match[2]);
}

export async function loadAvailability(): Promise<AvailabilitySettings> {
  const row = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'availability'");
  if (!row) return DEFAULT_AVAILABILITY;
  try {
    const parsed = JSON.parse(row.value) as Partial<AvailabilitySettings>;
    return {
      ...DEFAULT_AVAILABILITY,
      ...parsed,
      minNoticeHours: Math.max(24, Number(parsed.minNoticeHours) || 24),
      weekdays: Array.isArray(parsed.weekdays) && parsed.weekdays.length ? parsed.weekdays.map(String) : DEFAULT_AVAILABILITY.weekdays,
    };
  } catch {
    return DEFAULT_AVAILABILITY;
  }
}

export function rulesFromSettings(settings: AvailabilitySettings): SlotRules {
  return {
    timezone: settings.timezone,
    slotMinutes: settings.slotMinutes,
    minNoticeMs: settings.minNoticeHours * 60 * 60 * 1000 || MIN_NOTICE_MS,
    horizonMs: settings.horizonDays * 24 * 60 * 60 * 1000 || MAX_HORIZON_MS,
    weekdays: settings.weekdays,
    dayStartMinutes: minutes(settings.dayStart, DAY_START_MINUTES),
    dayEndMinutes: minutes(settings.dayEnd, DAY_END_MINUTES),
  };
}

let cachedGoogleToken:{value:string;until:number}|undefined;
function offlineGoogleConfigured(){
  return !!(process.env.GOOGLE_CALENDAR_REFRESH_TOKEN && process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET);
}
async function googleToken(){
  if(!offlineGoogleConfigured())return process.env.GOOGLE_CALENDAR_ACCESS_TOKEN;
  if(cachedGoogleToken && Date.now()<cachedGoogleToken.until)return cachedGoogleToken.value;
  const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({
    grant_type:"refresh_token",refresh_token:process.env.GOOGLE_CALENDAR_REFRESH_TOKEN!,
    client_id:process.env.GOOGLE_OAUTH_CLIENT_ID!,client_secret:process.env.GOOGLE_OAUTH_CLIENT_SECRET!}),cache:"no-store",signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw Error("Calendar authorization needs attention.");
  const data=await response.json();
  if(typeof data.access_token!=="string")throw Error("Calendar authorization needs attention.");
  cachedGoogleToken={value:data.access_token,until:Date.now()+Math.max(0,Number(data.expires_in||3600)-90)*1000};
  return cachedGoogleToken.value;
}
export function googleCalendarAuthorized() {
  return !process.env.STUDIO_STATIC_PREVIEW && Boolean(offlineGoogleConfigured() || process.env.GOOGLE_CALENDAR_ACCESS_TOKEN);
}

export function callsCalendarId() {
  return process.env.GOOGLE_CALLS_CALENDAR_ID?.trim() || "";
}

export function calendarConfigured() {
  return googleCalendarAuthorized() && Boolean(process.env.GOOGLE_CALENDAR_ID || callsCalendarId());
}

/** The Note/holds calendar already used for free/busy. */
export function holdsCalendarId() {
  return process.env.GOOGLE_CALENDAR_ID || "";
}

/** Weddings calendar Dylan named. Override only if Google's id is not the mailbox address. */
export function weddingsCalendarId() {
  return process.env.GOOGLE_WEDDINGS_CALENDAR_ID || "weddings@spanglermediaco.com";
}

export function calendarSetupMessage() {
  return "Google Calendar is not connected. Set GOOGLE_CALENDAR_ACCESS_TOKEN to a Google OAuth token with https://www.googleapis.com/auth/calendar, and GOOGLE_CALENDAR_ID to the Note/holds calendar this studio already uses for free/busy. Confirmed weddings are written to weddings@spanglermediaco.com. Set GOOGLE_WEDDINGS_CALENDAR_ID only if that calendar's id is different from the address.";
}

type GEvent = { id: string; summary?: string; colorId?: string };

export async function calendarFetch(path: string, init?: RequestInit) {
  const token = await googleToken();
  if (!token) return null;
  const response = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    signal: AbortSignal.timeout(6000),
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  return response;
}

/** Find DSWEDDING FILMS (HOLD) for this date and mark it Confirmed on the Weddings calendar. */
export async function confirmWeddingHold(input: { couple: string; eventDate: string; venue: string }) {
  const token = await googleToken();
  const holds = holdsCalendarId();
  const weddings = weddingsCalendarId();
  if (!token || !holds) {
    console.info(`[calendar] ${calendarSetupMessage()}`);
    return { ok: false as const, detail: calendarSetupMessage() };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.eventDate)) {
    return { ok: false as const, detail: "No wedding date is on the deal, so the calendar was left alone." };
  }
  const nextDay = (() => {
    const [year, month, day] = input.eventDate.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
  })();
  const start = new Date(`${input.eventDate}T00:00:00-05:00`);
  const end = new Date(`${nextDay}T00:00:00-05:00`);
  const names = input.couple.toLowerCase().split(/\s+/).filter((part) => part.length > 2 && part !== "and");
  const lists = [holds];
  if (weddings && weddings !== holds) lists.push(weddings);
  let found: { calendarId: string; event: GEvent } | null = null;
  for (const calendarId of lists) {
    const params = new URLSearchParams({
      q: "DSWEDDING FILMS (HOLD)",
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      singleEvents: "true",
      maxResults: "20",
    });
    const response = await calendarFetch(`/calendars/${encodeURIComponent(calendarId)}/events?${params}`);
    if (!response?.ok) continue;
    const payload = (await response.json()) as { items?: GEvent[] };
    const items = payload.items ?? [];
    const match = items.find((event) => {
      const summary = (event.summary || "").toLowerCase();
      if (!summary.includes("hold")) return false;
      return names.length === 0 || names.some((part) => summary.includes(part));
    }) || items.find((event) => (event.summary || "").toLowerCase().includes("hold"));
    if (match) {
      found = { calendarId, event: match };
      break;
    }
  }
  const summary = `DSWEDDING FILMS (Confirmed) ${input.couple}`.trim();
  if (!found) {
    const created = await calendarFetch(`/calendars/${encodeURIComponent(weddings)}/events`, {
      method: "POST",
      body: JSON.stringify({
        summary,
        colorId: "9",
        description: input.venue ? `Confirmed wedding at ${input.venue}` : "Confirmed wedding",
        start: { date: input.eventDate },
        end: { date: nextDay },
      }),
    });
    if (!created?.ok) {
      const text = created ? await created.text() : "no response";
      return { ok: false as const, detail: `No HOLD event was found, and creating Confirmed on the Weddings calendar failed. ${text.slice(0, 180)}` };
    }
    return { ok: true as const, detail: "No HOLD event was on the calendar. Created DSWEDDING FILMS (Confirmed) on the Weddings calendar." };
  }
  let eventId = found.event.id;
  let calendarId = found.calendarId;
  if (found.calendarId !== weddings) {
    const moved = await calendarFetch(
      `/calendars/${encodeURIComponent(found.calendarId)}/events/${encodeURIComponent(found.event.id)}/move?destination=${encodeURIComponent(weddings)}`,
      { method: "POST" },
    );
    if (moved?.ok) {
      const body = (await moved.json()) as { id?: string };
      eventId = body.id || eventId;
      calendarId = weddings;
    }
  }
  const renamed = (found.event.summary || summary).replace(/\(HOLD\)/gi, "(Confirmed)").replace(/\bHOLD\b/g, "Confirmed");
  const patched = await calendarFetch(`/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`, {
    method: "PATCH",
    body: JSON.stringify({ summary: renamed, colorId: "9" }),
  });
  if (!patched?.ok) {
    return { ok: false as const, detail: "Found the HOLD event but could not rename it to Confirmed." };
  }
  return { ok: true as const, detail: `Renamed the hold to Confirmed in blue on ${calendarId === weddings ? "the Weddings calendar" : calendarId}.` };
}

/** Google Calendar free/busy. Returns nothing until a token and calendar id are set. */
export async function googleBusy(start: Date, end: Date): Promise<BusyRange[]> {
  if (!calendarConfigured()) return [];
  const token = await googleToken();
  const ids = [...new Set([process.env.GOOGLE_CALENDAR_ID, callsCalendarId(),
    ...(process.env.GOOGLE_BUSY_CALENDAR_IDS || "").split(",").map(value => value.trim())].filter((id): id is string => Boolean(id)))];
  const response = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    signal: AbortSignal.timeout(6000),
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      items: ids.map(id=>({id})),
    }),
  });
  if (!response.ok) throw Error("Calendar conflicts could not be checked. Please try again later.");
  const payload = (await response.json()) as {
    calendars?: Record<string, { busy?: { start: string; end: string }[] }>;
  };
  return ids.flatMap(id=>{
  const ranges = payload.calendars?.[id]?.busy;
  if (!Array.isArray(ranges)) throw Error("Calendar conflicts could not be checked. Please try again later.");
  return ranges;
  });
}

export async function openSlots(now = new Date(), skipAppointmentId: string | null = null) {
  const settings = await loadAvailability();
  const rules = rulesFromSettings(settings);
  const taken = await all<{ starts_at: string; ends_at:string }>("SELECT starts_at, ends_at FROM appointments WHERE status = 'booked' AND (? IS NULL OR id != ?)", [skipAppointmentId, skipAppointmentId]);
  const horizon = new Date(now.getTime() + (rules.horizonMs ?? MAX_HORIZON_MS) + settings.slotMinutes * 60000 + CALL_BUFFER_MS);
  const busy = [...await googleBusy(now, horizon), ...taken.map(row=>({start:row.starts_at,end:row.ends_at}))];
  return { settings, rules, taken: taken.map((row) => row.starts_at), busy };
}
