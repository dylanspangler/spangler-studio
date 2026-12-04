"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function AvailabilityForm({
  dayStart,
  dayEnd,
  weekdays,
  minNoticeHours,
  horizonDays,
}: {
  dayStart: string;
  dayEnd: string;
  weekdays: string[];
  minNoticeHours: number;
  horizonDays: number;
}) {
  const router = useRouter();
  const [days, setDays] = useState(weekdays);
  const [message, setMessage] = useState("");

  return (
    <form
      className="grid gap-3 rounded-xl border bg-card p-4"
      data-preview-local="true"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const response = await fetch("/api/admin/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save-availability",
            dayStart: form.get("dayStart"),
            dayEnd: form.get("dayEnd"),
            minNoticeHours: Number(form.get("minNoticeHours")),
            horizonDays: Number(form.get("horizonDays")),
            weekdays: days,
          }),
        });
        const result = await response.json();
        setMessage(response.ok ? "Availability saved. The public booking page uses these hours." : result.error || "Could not save.");
        if (response.ok) router.refresh();
      }}
    >
      <h2 className="font-medium">Availability</h2>
      <p className="text-sm text-muted-foreground">Consultations are 30 minutes. Connected Google calendars block off busy times. Clients only see open times, and calls require at least 24 hours’ notice.</p>
      <div className="flex flex-wrap gap-2">
        {DAYS.map((day) => (
          <button
            key={day}
            type="button"
            aria-pressed={days.includes(day)}
            onClick={() => setDays((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day])}
            className={`rounded-md border px-3 py-2 text-sm ${days.includes(day) ? "bg-primary text-primary-foreground" : ""}`}
          >
            {day}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="text-sm">Start<input name="dayStart" type="time" required defaultValue={dayStart} className="mt-1 h-10 w-full rounded-md border px-2" /></label>
        <label className="text-sm">End<input name="dayEnd" type="time" required defaultValue={dayEnd} className="mt-1 h-10 w-full rounded-md border px-2" /></label>
        <label className="text-sm">Notice hours<input name="minNoticeHours" type="number" min={24} max={720} required defaultValue={minNoticeHours} className="mt-1 h-10 w-full rounded-md border px-2" /></label>
        <label className="text-sm">Days ahead<input name="horizonDays" type="number" min={2} max={90} required defaultValue={horizonDays} className="mt-1 h-10 w-full rounded-md border px-2" /></label>
      </div>
      <Button type="submit">Save availability</Button>
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </form>
  );
}
