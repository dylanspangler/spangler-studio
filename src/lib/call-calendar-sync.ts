import { createHash } from "node:crypto";
import { all, run } from "./db";
import { loadCallDetails } from "./call-details";
import { calendarFetch, callsCalendarId, googleCalendarAuthorized } from "./calendar";

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function syncCallCalendar(id: string) {
  if (!googleCalendarAuthorized()) return;
  const call = await loadCallDetails(id);
  if (!call?.revision) return;
  const calendarId = call.calendarId || callsCalendarId();
  if (!calendarId) return;

  const eventId = createHash("sha256").update("spangler-call:" + id).digest("hex");
  const collection = `/calendars/${encodeURIComponent(calendarId)}/events`;
  const eventPath = `${collection}/${eventId}`;
  const event = {
    summary: call.title,
    description: escapeHtml(call.notes).replace(/\n/g, "<br>"),
    start: { dateTime: call.start },
    end: { dateTime: call.end },
    visibility: "private",
    transparency: "opaque",
  };

  if (call.status === "cancelled") {
    const response = await calendarFetch(eventPath, { method: "DELETE" });
    if (!response?.ok && response?.status !== 404 && response?.status !== 410) {
      throw new Error("The cancelled call could not be removed from Google Calendar.");
    }
  } else {
    const update = () => calendarFetch(eventPath, { method: "PATCH", body: JSON.stringify(event) });
    let response = await update();
    if (response?.status === 404) {
      response = await calendarFetch(collection, { method: "POST", body: JSON.stringify({ ...event, id: eventId }) });
      if (response?.status === 409) response = await update();
    }
    if (!response?.ok) throw new Error("The consultation could not be saved to Google Calendar.");
  }

  // The revision makes a concurrent move or cancellation eligible for another sync.
  await run(`UPDATE appointments SET google_calendar_id=COALESCE(google_calendar_id, ?),
             calendar_synced_revision=CASE WHEN calendar_revision=? THEN ? ELSE 0 END WHERE id=?`,
    [calendarId, call.revision, call.revision, id]);
}

export async function syncCallCalendarSafely(id: string) {
  try {
    await syncCallCalendar(id);
  } catch (error) {
    console.error("[calls calendar]", id, error instanceof Error ? error.message : "Sync failed");
  }
}

export async function retryCallCalendar() {
  if (!googleCalendarAuthorized() || !callsCalendarId()) return;
  const calls = await all<{ id: string }>(
    `SELECT id FROM appointments WHERE calendar_synced_revision < calendar_revision AND ends_at > ?
      ORDER BY starts_at LIMIT 10`,
    [new Date().toISOString()],
  );
  await Promise.all(calls.map(call => syncCallCalendarSafely(call.id)));
}
