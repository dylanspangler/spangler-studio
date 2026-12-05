import { all, contactName, get, run, type ContactRow } from "./db";
import { deliverEmail, newId } from "./mail";

export type ThreadMessage = {
  id: string;
  direction: "inbound" | "outbound";
  subject: string;
  body: string;
  at: string;
  status: string;
  kind: "email" | "note";
};

export function gmailConfigured() {
  return Boolean(process.env.GMAIL_ACCESS_TOKEN);
}

export function gmailMailbox() {
  return process.env.GMAIL_MAILBOX || "weddings@spanglermediaco.com";
}

/** Pull recent Gmail messages from this client into the local thread. No-op until a token is set. */
export async function syncGmailThread(contact: ContactRow) {
  const token = process.env.GMAIL_ACCESS_TOKEN;
  if (!token || !contact.email) return 0;
  const query = encodeURIComponent(`from:${contact.email} newer_than:365d`);
  const listResponse = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=8`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!listResponse.ok) return 0;
  const list = (await listResponse.json()) as { messages?: { id: string }[] };
  let added = 0;
  for (const item of list.messages ?? []) {
    const existing = await get<{ id: string }>("SELECT id FROM email_log WHERE provider_id = ?", [item.id]);
    if (existing) continue;
    const messageResponse = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${item.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=Date`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!messageResponse.ok) continue;
    const message = (await messageResponse.json()) as {
      snippet?: string;
      internalDate?: string;
      payload?: { headers?: { name: string; value: string }[] };
    };
    const subject = message.payload?.headers?.find((header) => header.name.toLowerCase() === "subject")?.value || "(no subject)";
    const at = message.internalDate ? new Date(Number(message.internalDate)).toISOString() : new Date().toISOString();
    await run(
      `INSERT INTO email_log (id, contact_id, template_key, to_email, subject, body, status, provider_id, direction, created_at)
       VALUES (?, ?, 'gmail', ?, ?, ?, 'received', ?, 'inbound', ?)`,
      [newId(), contact.id, contact.email, subject, message.snippet || "", item.id, at],
    );
    added += 1;
  }
  return added;
}

export async function threadFor(contactId: string): Promise<ThreadMessage[]> {
  const emails = await all<{
    id: string;
    subject: string;
    body: string;
    status: string;
    direction: string | null;
    created_at: string;
  }>(
    "SELECT id, subject, body, status, direction, created_at FROM email_log WHERE contact_id = ? ORDER BY created_at ASC",
    [contactId],
  );
  const notes = await all<{ id: string; body: string; created_at: string }>(
    "SELECT id, body, created_at FROM notes WHERE contact_id = ? ORDER BY created_at ASC",
    [contactId],
  );
  const messages: ThreadMessage[] = [
    ...emails.map((email) => ({
      id: email.id,
      direction: email.direction === "inbound" ? "inbound" as const : "outbound" as const,
      subject: email.subject,
      body: email.body,
      at: email.created_at,
      status: email.status,
      kind: "email" as const,
    })),
    ...notes.map((note) => ({
      id: note.id,
      direction: "outbound" as const,
      subject: "Note",
      body: note.body,
      at: note.created_at,
      status: "note",
      kind: "note" as const,
    })),
  ];
  return messages.sort((a, b) => a.at.localeCompare(b.at));
}

/** Is this a wedding client? Uses the chosen project, else the contact's newest one. */
async function weddingClient(contactId: string, dealId: string | null) {
  const row = await get<{ kind: string }>(
    `SELECT p.kind FROM deals d JOIN pipelines p ON p.id = d.pipeline_id WHERE d.contact_id = ? ${dealId ? "AND d.id = ?" : ""} ORDER BY d.created_at DESC LIMIT 1`,
    dealId ? [contactId, dealId] : [contactId],
  );
  return row?.kind === "wedding";
}

export async function sendReply(contactId: string, subject: string, body: string, dealId: string | null = null) {
  const contact = await get<ContactRow>("SELECT * FROM contacts WHERE id = ?", [contactId]);
  if (!contact) throw new Error("Contact not found.");
  if (dealId && !(await get("SELECT id FROM deals WHERE id=? AND contact_id=?", [dealId, contactId]))) throw new Error("This project does not belong to the selected contact.");
  const textBody = body.trim();
  if (!textBody) throw new Error("Write a reply first.");
  const { emailSignature } = await import("./profile");
  const signature = await emailSignature();
  const text = signature ? `${textBody}\n\n${signature}` : textBody;
  const title = subject.trim() || `Note from DS Wedding Films`;
  const result = contact.email
    ? await deliverEmail(contact.email, title, text, undefined, { wedding: await weddingClient(contactId, dealId) })
    : { status: "failed" as const, providerId: null, error: "Contact has no email address." };
  await run(
    `INSERT INTO email_log (id, contact_id, deal_id, template_key, to_email, subject, body, status, provider_id, error, direction, created_at)
     VALUES (?, ?, ?, 'reply', ?, ?, ?, ?, ?, ?, 'outbound', ?)`,
    [newId(), contact.id, dealId, contact.email || "(none)", title, text, result.status, result.providerId, result.error, new Date().toISOString()],
  );
  return { status: result.status, name: contactName(contact), error: result.error };
}
