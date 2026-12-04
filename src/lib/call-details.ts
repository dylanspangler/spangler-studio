import { contactName, get, parseFields, type ContactRow } from "./db";

type CallRecord = ContactRow & {
  appointment_id: string;
  starts_at: string;
  ends_at: string;
  appointment_status: string;
  calendar_revision: number;
  booking_phone: string;
  google_calendar_id: string | null;
  event_date: string | null;
  venue: string | null;
  package_name: string | null;
};

export async function loadCallDetails(id: string) {
  const call = await get<CallRecord>(
    `SELECT c.*, a.id AS appointment_id, a.starts_at, a.ends_at, a.status AS appointment_status,
            a.booking_phone, a.calendar_revision, a.google_calendar_id, d.event_date, d.venue, d.package_name
       FROM appointments a JOIN contacts c ON c.id=a.contact_id
       LEFT JOIN deals d ON d.id=a.deal_id WHERE a.id=?`, [id],
  );
  if (!call) return null;
  const fields = parseFields(call.custom_fields);
  const values = [
    ["Phone", call.booking_phone || call.phone],
    ["Email", call.email],
    ["Wedding date", call.event_date || fields.wedding_date],
    ["Venue", call.venue || fields.venue],
    ["Package", call.package_name],
    ["Budget", fields.budget],
    ["Services", fields.services],
    ["How they found us", fields.how_found],
    ["Inquiry notes", fields.details],
  ];
  return {
    id: call.appointment_id, start: call.starts_at, end: call.ends_at, status: call.appointment_status,
    calendarId: call.google_calendar_id, revision: call.calendar_revision,
    title: `Consultation · ${contactName(call)}`,
    notes: values.filter(([, value]) => value?.trim()).map(([label, value]) => `${label}: ${value?.trim()}`).join("\n").slice(0, 7000),
  };
}
