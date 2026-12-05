// "How has booking been so far?" asked once a deposit is paid. One answer per deposit invoice; a client can change it.
import { randomUUID } from "node:crypto";
import { all, get, run } from "./db";
import { logActivity } from "./flows";

export type Rating = "good" | "bad";

/** Older deposit invoices were stored before invoice kinds existed and only say so in their title. */
export function isDepositInvoice(invoice: { kind: string | null; title: string }) {
  return invoice.kind === "deposit" || invoice.title.startsWith("50% deposit");
}

export async function feedbackInvoice(token: string) {
  return get<{ id: string; contact_id: string; deal_id: string | null; status: string; kind: string | null; title: string }>(
    "SELECT id, contact_id, deal_id, status, kind, title FROM invoices WHERE token = ?", [token]);
}

export async function existingFeedback(invoiceId: string) {
  return get<{ rating: Rating; comment: string }>("SELECT rating, comment FROM client_feedback WHERE invoice_id = ?", [invoiceId]);
}

export async function saveFeedback(token: string, rating: Rating, comment: string) {
  const invoice = await feedbackInvoice(token);
  if (!invoice || invoice.status !== "paid" || !isDepositInvoice(invoice)) throw new Error("Feedback opens once your booking is paid.");
  const text = rating === "bad" ? comment.trim().slice(0, 2000) : "";
  const at = new Date().toISOString();
  const before = await existingFeedback(invoice.id);
  await run(
    `INSERT INTO client_feedback (id, invoice_id, contact_id, deal_id, rating, comment, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(invoice_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, updated_at = excluded.updated_at`,
    [randomUUID(), invoice.id, invoice.contact_id, invoice.deal_id, rating, text, at, at],
  );
  if (!before || before.rating !== rating || before.comment !== text) {
    const body = rating === "good" ? "Booking experience: good." : `Booking experience: not great.${text ? ` They said: "${text}"` : ""}`;
    await logActivity(invoice.contact_id, invoice.deal_id, "feedback", body);
  }
  return { rating, comment: text };
}

export async function recentFeedback(limit = 5) {
  return all<{ rating: Rating; comment: string; updated_at: string; contact_id: string; name: string }>(
    `SELECT f.rating, f.comment, f.updated_at, f.contact_id, c.first_name || ' ' || c.last_name AS name
     FROM client_feedback f JOIN contacts c ON c.id = f.contact_id ORDER BY f.updated_at DESC LIMIT ?`, [limit]);
}

export async function feedbackCounts() {
  const rows = await all<{ rating: Rating; count: number }>("SELECT rating, COUNT(*) AS count FROM client_feedback GROUP BY rating");
  return { good: Number(rows.find(row => row.rating === "good")?.count ?? 0), bad: Number(rows.find(row => row.rating === "bad")?.count ?? 0) };
}
