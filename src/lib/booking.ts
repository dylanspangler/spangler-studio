export const BOOKING_TZ = "America/New_York";
export const SLOT_MINUTES = 30;
export const MIN_NOTICE_MS = 24 * 60 * 60 * 1000;
export const MAX_HORIZON_MS = 21 * 24 * 60 * 60 * 1000;
export const DAY_START_MINUTES = 9 * 60;
export const DAY_END_MINUTES = 20 * 60;

export const CALL_BUFFER_MS = 30 * 60 * 1000;

const WEEKDAYS = new Set(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);

export type Slot = { start: string; label: string };

function partsInZone(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const map: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  return {
    weekday: map.weekday,
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
  };
}

/** Convert a wall-clock time in America/New_York to a UTC Date. */
export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone = BOOKING_TZ,
) {
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const zoned = partsInZone(utcGuess, timeZone);
  const asUtc = Date.UTC(
    zoned.year,
    zoned.month - 1,
    zoned.day,
    zoned.hour,
    zoned.minute,
    0,
  );
  const offset = asUtc - utcGuess.getTime();
  return new Date(utcGuess.getTime() - offset);
}

export function formatSlotLabel(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: BOOKING_TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatWhen(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: BOOKING_TZ,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}

export type BusyRange = { start: string; end: string };

export type SlotRules = {
  timezone?: string;
  slotMinutes?: number;
  minNoticeMs?: number;
  horizonMs?: number;
  weekdays?: string[];
  dayStartMinutes?: number;
  dayEndMinutes?: number;
};

export function bufferedCallBounds(start: Date, end: Date) {
  return {
    before: new Date(start.getTime() - CALL_BUFFER_MS).toISOString(),
    after: new Date(end.getTime() + CALL_BUFFER_MS).toISOString(),
  };
}

export function buildSlots(
  now = new Date(),
  taken: string[] = [],
  rules: SlotRules = {},
  busy: BusyRange[] = [],
): Slot[] {
  const timezone = rules.timezone || BOOKING_TZ;
  const slotMinutes = rules.slotMinutes || SLOT_MINUTES;
  const ranges = busy.map(range => ({start: Date.parse(range.start), end: Date.parse(range.end)}));
  const knownStarts = new Set(ranges.map(range => range.start));
  for (const iso of taken) {
    const start = Date.parse(iso);
    if (!knownStarts.has(start)) ranges.push({start, end: start + slotMinutes * 60000});
  }
  const earliest = now.getTime() + Math.max(MIN_NOTICE_MS, rules.minNoticeMs ?? MIN_NOTICE_MS);
  const latest = now.getTime() + (rules.horizonMs ?? MAX_HORIZON_MS);
  const weekdays = new Set(rules.weekdays ?? [...WEEKDAYS]);
  const dayStart = rules.dayStartMinutes ?? DAY_START_MINUTES;
  const dayEnd = rules.dayEndMinutes ?? DAY_END_MINUTES;
  const slots: Slot[] = [];
  const today = partsInZone(now, timezone);
  const noon = zonedTimeToUtc(today.year, today.month, today.day, 12, 0, timezone);
  const horizonDays = Math.ceil((rules.horizonMs ?? MAX_HORIZON_MS) / (24 * 60 * 60 * 1000)) + 1;
  for (let i = 0; i <= horizonDays; i++) {
    const z = partsInZone(new Date(noon.getTime() + i * 24 * 60 * 60 * 1000), timezone);
    if (!weekdays.has(z.weekday)) continue;
    for (let minutes = dayStart; minutes + slotMinutes <= dayEnd; minutes += slotMinutes) {
      const start = zonedTimeToUtc(z.year, z.month, z.day, Math.floor(minutes / 60), minutes % 60, timezone);
      const ms = start.getTime();
      if (ms < earliest || ms > latest) continue;
      const iso = start.toISOString();
      const end = ms + slotMinutes * 60000;
      if (ranges.some(range => ms < range.end + CALL_BUFFER_MS && end > range.start - CALL_BUFFER_MS)) continue;
      slots.push({ start: iso, label: formatSlotLabel(iso) });
    }
  }
  return slots;
}

export function isValidSlot(
  startIso: string,
  now = new Date(),
  taken: string[] = [],
  rules: SlotRules = {},
  busy: BusyRange[] = [],
) {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return false;
  return buildSlots(now, taken, rules, busy).some((slot) => slot.start === start.toISOString());
}

export function validCallPhone(phone: string) {
  return phone.length <= 50 && /^\+?[0-9().\s-]+$/.test(phone) && /^\d{7,15}$/.test(phone.replace(/\D/g, ""));
}
