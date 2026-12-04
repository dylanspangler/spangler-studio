import { StudioCalendar, type CalendarEvent } from "@/components/admin/studio-calendar";
import { publicUrl } from "@/lib/mail";
import { AvailabilityForm } from "@/components/admin/availability-form";
import { loadAvailability, calendarConfigured, callsCalendarId } from "@/lib/calendar";
import { all } from "@/lib/db";

export const dynamic = "force-dynamic";

function nyDay(isoOrDate: string) {
  const iso = isoOrDate.length === 10 ? `${isoOrDate}T16:00:00.000Z` : isoOrDate;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; start?: string }> }) {
  const query = await searchParams;
  const view = query.view === "week" ? "week" : "month";
  const today = nyDay(new Date().toISOString());
  const candidate = query.start || "";
  const parsed = new Date(candidate + "T12:00:00Z");
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(candidate) && Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === candidate ? candidate : today;
  const feedKey = process.env.STUDIO_STATIC_PREVIEW ? "" : process.env.CALL_CALENDAR_FEED_KEY;
  const feed = feedKey && feedKey.length>=32 && process.env.APP_URL ? new URL("/api/calendar/calls?key="+encodeURIComponent(feedKey),process.env.APP_URL).href : "";
  const settings = await loadAvailability();
  const appointments = await all<{ id: string; starts_at: string; title: string; contact_id: string; phone: string }>(
    `SELECT a.id, a.starts_at, COALESCE(d.title, c.first_name || ' ' || c.last_name) AS title, a.contact_id, COALESCE(NULLIF(a.booking_phone, ''), c.phone) AS phone
     FROM appointments a JOIN contacts c ON c.id = a.contact_id
     LEFT JOIN deals d ON d.id = a.deal_id
     WHERE a.status = 'booked'`,
  );
  const dated = await all<{ id: string; title: string; event_date: string; contact_id: string; kind: string }>(
    `SELECT d.id, d.title, d.event_date, d.contact_id, p.kind
     FROM deals d JOIN pipelines p ON p.id = d.pipeline_id
     WHERE d.event_date != ''`,
  );
  const events: CalendarEvent[] = [
    ...appointments.map<CalendarEvent>((item) => ({
      id: item.id,
      title: item.title,
      when: new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(new Date(item.starts_at)),
      day: nyDay(item.starts_at),
      contactId: item.contact_id,
      kind: "Consult",
      phone: item.phone,
    })),
    ...dated.map<CalendarEvent>((item) => ({
      id: item.id,
      title: item.title,
      when: "All day",
      day: item.event_date,
      contactId: item.contact_id,
      kind: item.kind === "wedding" ? "Wedding" : "Shoot",
    })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <StudioCalendar events={events} today={today} initialAnchor={anchor} initialView={view} connected={calendarConfigured()} callSync={calendarConfigured() && Boolean(callsCalendarId())}
        bookingUrl={!process.env.STUDIO_STATIC_PREVIEW && process.env.APP_URL ? publicUrl("/book") : ""} />
      <details className="studio-panel">
        <summary>Apple Calendar subscription</summary>
        {feed ? <a className="mt-3 inline-block underline" href={feed.replace(/^https?:/,"webcal:")}>Subscribe to studio calls</a> : <p className="mt-2 text-sm text-muted-foreground">Set up the private call feed on the connected CRM to subscribe in Apple Calendar.</p>}
      </details>
      <AvailabilityForm
        dayStart={settings.dayStart}
        dayEnd={settings.dayEnd}
        weekdays={settings.weekdays}
        minNoticeHours={settings.minNoticeHours}
        horizonDays={settings.horizonDays}
      />
    </div>
  );
}
