"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Link2 } from "lucide-react";

export type CalendarEvent = { id: string; title: string; when: string; day: string; contactId: string; kind: "Consult" | "Wedding" | "Shoot"; phone?: string };
type View = "week" | "month";
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const tones = {
  Consult: "bg-blue-100 text-blue-950",
  Wedding: "bg-indigo-100 text-indigo-950",
  Shoot: "bg-teal-100 text-teal-950",
};
const date = (day: string) => new Date(day + "T12:00:00Z");
const dayString = (d: Date) => d.toISOString().slice(0, 10);
const format = (day: string, options: Intl.DateTimeFormatOptions) => date(day).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
function shift(day: string, days: number) {
  const d = date(day);
  d.setUTCDate(d.getUTCDate() + days);
  return dayString(d);
}

export function StudioCalendar({ events, today, initialView, initialAnchor, connected, callSync, bookingUrl }: {
  events: CalendarEvent[];
  today: string;
  initialView: View;
  initialAnchor: string;
  connected: boolean;
  callSync: boolean;
  bookingUrl: string;
}) {
  const [view, setView] = useState<View>(initialView);
  const [anchor, setAnchor] = useState(initialAnchor);
  const [selected, setSelected] = useState(initialAnchor);
  const [shareUrl, setShareUrl] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const first = view === "week" ? anchor : anchor.slice(0, 8) + "01";
  const gridStart = shift(first, -date(first).getUTCDay());
  const monthDays = new Date(Date.UTC(date(first).getUTCFullYear(), date(first).getUTCMonth() + 1, 0)).getUTCDate();
  const count = view === "week" ? 7 : Math.ceil((date(first).getUTCDay() + monthDays) / 7) * 7;
  const days = Array.from({ length: count }, (_, i) => shift(gridStart, i));
  const last = days[days.length - 1];
  const byDay: Record<string, CalendarEvent[]> = {};
  for (const event of events) (byDay[event.day] ||= []).push(event);
  const period = view === "month"
    ? format(anchor, { month: "long", year: "numeric" })
    : `${format(gridStart, { month: "short", day: "numeric" })} – ${format(last, { month: "short", day: "numeric", year: "numeric" })}`;
  const control = "inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium hover:bg-sky-50";

  function go(day: string) {
    setAnchor(day);
    setSelected(day);
  }

  function move(direction: number) {
    if (view === "week") return go(shift(anchor, 7 * direction));
    const month = date(first);
    month.setUTCMonth(month.getUTCMonth() + direction);
    go(dayString(month));
  }

  function share() {
    setShareUrl(bookingUrl || new URL("/book/", window.location.origin).href);
    setCopyStatus("");
    dialog.current?.showModal();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyStatus("Booking link copied.");
    } catch {
      setCopyStatus("Select and copy the link above.");
    }
  }

  return (
    <section className="space-y-3">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl">Calendar</h1>
          <p className="text-sm text-muted-foreground">{callSync ? "Booked calls sync to your Google calls calendar." : connected ? "Google busy times are included. Choose a calls calendar to sync appointments." : "Booking uses studio hours until Google Calendar is connected."}</p>
        </div>
        <button type="button" onClick={share} className="inline-flex items-center gap-2 rounded-xl bg-[#164565] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#205b80]"><CalendarDays size={17} /> Schedule meeting</button>
      </header>
      <div className="flex flex-wrap items-center gap-1.5" aria-label="Calendar controls">
        <div className="flex rounded-lg bg-slate-200/80 p-0.5">
          {(["month", "week"] as const).map(mode => (
            <button key={mode} type="button" aria-pressed={view === mode} onClick={() => { setView(mode); setAnchor(selected); }} className={`h-8 rounded-md px-3 text-sm capitalize ${view === mode ? "bg-white font-semibold shadow-sm" : "hover:bg-white/60"}`}>{mode}</button>
          ))}
        </div>
        <button type="button" onClick={() => move(-1)} className={control}><ChevronLeft size={15} aria-hidden /> Previous</button>
        <button type="button" onClick={() => move(1)} className={control}>Next <ChevronRight size={15} aria-hidden /></button>
        <Link href="/book" className={control}>Public booking</Link>
        <button type="button" onClick={() => go(today)} className={control}>Today</button>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b px-4 py-3 text-xl font-semibold" aria-live="polite">{period}</h2>
        <div className="grid grid-cols-7 border-b bg-slate-50 text-center">
          {weekdays.map(day => <div key={day} className="py-2 text-xs font-medium text-slate-600 sm:text-sm">{day}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day, index) => {
            const outside = view === "month" && day.slice(0, 7) !== anchor.slice(0, 7);
            const entries = byDay[day] ?? [];
            return (
              <div key={day} className={`min-w-0 border-b border-slate-200 p-1 sm:p-2 ${index % 7 !== 6 ? "border-r" : ""} ${view === "week" ? "min-h-44 sm:min-h-64" : "min-h-16 sm:min-h-24"} ${selected === day ? "bg-sky-50" : outside ? "bg-slate-50 text-slate-500" : ""}`}>
                <button type="button" aria-label={format(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                  aria-current={today === day ? "date" : undefined} aria-pressed={selected === day}
                  onClick={() => setSelected(day)} className={`mx-auto flex size-7 items-center justify-center rounded-full text-sm sm:ml-auto sm:mr-0 ${today === day ? "bg-[#b62436] font-semibold text-white" : "hover:bg-sky-100"}`}>{Number(day.slice(-2))}</button>
                <div className="mt-1 flex flex-wrap justify-center gap-1 sm:hidden" aria-hidden="true">
                  {entries.slice(0, 3).map(e => <span key={e.id} className={`size-2 rounded-full bg-current ${tones[e.kind].split(" ")[1]}`} />)}
                </div>
                <ul className="mt-1 hidden space-y-1 sm:block">
                  {entries.map(event => <li key={event.id}><Link title={`${event.when} · ${event.title}`} href={`/admin/contacts/${event.contactId}`} className={`block truncate rounded px-1.5 py-1 text-xs hover:underline ${tones[event.kind]}`}>{event.kind === "Consult" && `${event.when} · `}{event.title}</Link></li>)}
                </ul>
              </div>
            );
          })}
        </div>
        <div className="space-y-2 bg-slate-50 px-4 py-3">
          <h3 className="text-sm font-semibold">{format(selected, { weekday: "long", month: "long", day: "numeric" })}</h3>
          {byDay[selected]?.length ? <ul className="flex flex-wrap gap-2">
            {byDay[selected]!.map(event => <li key={event.id}><Link href={`/admin/contacts/${event.contactId}`} className={`block rounded-lg px-2.5 py-1.5 text-sm hover:underline ${tones[event.kind]}`}>{event.when} · {event.title}{event.phone && ` · ${event.phone}`}</Link></li>)}
          </ul> : <p className="text-sm text-muted-foreground">No studio events.</p>}
        </div>
      </div>
      <dialog ref={dialog} aria-labelledby="schedule-heading" className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl border bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-900/40 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id="schedule-heading" className="text-xl font-semibold">Schedule a meeting</h2>
          <form method="dialog" data-preview-local="true"><button className={control}>Close</button></form>
        </div>
        <p className="my-3 text-sm text-slate-600">Share this link with your client. They’ll enter their details, then choose a consultation time at least 24 hours in advance.</p>
        <label className="grid gap-1 text-sm font-medium">Booking link<input readOnly value={shareUrl} onFocus={e => e.currentTarget.select()} className="rounded-lg border px-3 py-2 text-sm" /></label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={copy} className={`${control} gap-2`}><Link2 size={16} /> Copy link</button>
          <Link href="/book" className={control}>View client booking page</Link>
        </div>
        <p role="status" className="mt-2 text-sm text-slate-600">{copyStatus}</p>
      </dialog>
    </section>
  );
}
