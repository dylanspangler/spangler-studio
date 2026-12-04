/**
 * A date as a client should read it: "June 12, 2027".
 * Date-only values (2027-06-12) are calendar days and never shift with time zones; full timestamps are shown in Eastern time.
 */
export function clientDate(value: string | null | undefined) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const day = new Date(`${value}T12:00:00Z`);
    return Number.isNaN(day.getTime()) ? value : new Intl.DateTimeFormat("en-US", { timeZone: "UTC", dateStyle: "long" }).format(day);
  }
  const moment = new Date(value);
  return Number.isNaN(moment.getTime()) ? value : new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", dateStyle: "long" }).format(moment);
}

/** A catalog description fit to show a client: internal source notes are left out. */
export function clientDetails(details: string | null | undefined) {
  const text = (details ?? "").trim();
  return /vidlead|product catalog/i.test(text) ? "" : text;
}

/** A compact date for the studio's own screens: "Feb 18, 2027". */
export function shortDate(value: string | null | undefined) {
  if (!value) return "";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const moment = new Date(dateOnly ? `${value}T12:00:00Z` : value);
  if (Number.isNaN(moment.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { timeZone: dateOnly ? "UTC" : "America/New_York", month: "short", day: "numeric", year: "numeric" }).format(moment);
}

/** A date and Eastern time for the studio's own screens: "Feb 18, 2027, 9:30 AM". */
export function shortDateTime(value: string | null | undefined) {
  if (!value) return "";
  const moment = new Date(value);
  if (Number.isNaN(moment.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(moment);
}
