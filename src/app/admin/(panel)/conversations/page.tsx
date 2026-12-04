import {ThreadList} from "@/components/admin/thread-list";
import { shortDate, shortDateTime } from "@/lib/dates";
import Link from "next/link";
import { ReplyBox } from "@/components/admin/reply-box";
import { all, contactName, type ContactRow, type DealRow } from "@/lib/db";
import { mergedEmailTemplates } from "@/lib/flows";
import { syncGmailThread, threadFor } from "@/lib/mailbox";

export const dynamic = "force-dynamic";

export default async function ConversationsPage({ searchParams }: { searchParams: Promise<{ c?: string; project?: string }> }) {
  const { c, project } = await searchParams;
  const contacts = await all<ContactRow & { last_at: string | null; wedding:string|null;inbound:string|null;seen:string|null }>(
    `SELECT c.*, (
       SELECT MAX(created_at) FROM (
         SELECT created_at FROM email_log WHERE contact_id = c.id
         UNION ALL
         SELECT created_at FROM notes WHERE contact_id = c.id
       )
     ) AS last_at,
     (SELECT MIN(d.event_date) FROM deals d JOIN pipelines p ON p.id=d.pipeline_id WHERE d.contact_id=c.id AND p.kind='wedding' AND d.event_date!='') AS wedding,
     (SELECT MAX(created_at) FROM email_log WHERE contact_id=c.id AND direction='inbound') AS inbound,
     (SELECT value FROM settings WHERE key='thread-seen:'||c.id) AS seen
     FROM contacts c
     ORDER BY last_at IS NULL, last_at DESC, c.updated_at DESC`,
  );
  const active = contacts.find(row=>row.id===c) ?? contacts[0];
  if (active) await syncGmailThread(active).catch(() => 0);
  const messages = active ? await threadFor(active.id) : [];
  const deals = active ? await all<DealRow>("SELECT * FROM deals WHERE contact_id=? ORDER BY updated_at DESC", [active.id]) : [];
  const deal = deals.find(item => item.id === project) ?? deals[0];
  const templates = active ? await mergedEmailTemplates(active.id, deal ?? null) : [];
  const catalog = await all<{ name: string; price_cents: number; details: string }>(
    "SELECT name, price_cents, details FROM catalog_items WHERE active = 1 AND kind IN ('wedding_package', 'addon') ORDER BY kind, price_cents",
  );

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-heading text-3xl">Conversations</h1>
        <p className="text-sm text-muted-foreground">
          Client messages and notes.
        </p>
      </div>
      <div className="conversation-layout">
        <ThreadList preview={process.env.STUDIO_STATIC_PREVIEW === "1"} active={active?.id||""} opened={messages.filter(m=>m.direction==="inbound" && m.kind==="email").at(-1)?.at||null} items={contacts.map(t=>({id:t.id,name:contactName(t),added:t.created_at,recent:t.last_at||t.updated_at,wedding:t.wedding,inbound:t.inbound,seen:t.seen}))}/>
        {active ? (
          <section className="flex min-h-[60vh] flex-col rounded-xl border bg-card">
            <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
              <div className="min-w-0">
                <h2 className="truncate font-medium"><Link className="underline underline-offset-4" href={`/admin/contacts/${active.id}`}>{contactName(active)}</Link></h2>
                <p className="truncate text-xs text-muted-foreground">{active.email}</p>
              </div>
              <Link
                href={`/admin/contacts/${active.id}`}
                className="shrink-0 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
              >
                Profile
              </Link>
            </header>
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
              {messages.length === 0 ? <p className="text-sm text-muted-foreground">No messages yet.</p> : null}
              {messages.map((message) => (
                <article
                  key={message.id}
                  className={`max-w-[40rem] rounded-2xl px-3 py-2 text-sm ${message.direction === "inbound" ? "self-start bg-muted" : "self-end bg-primary text-primary-foreground"}`}
                >
                  <p className="text-xs opacity-80">{message.kind === "note" ? "Note" : message.direction === "inbound" ? "Client" : "You"} · {message.subject}</p>
                  <p className="mt-1 whitespace-pre-wrap">{message.body}</p>
                  <p className="mt-1 text-xs opacity-70">{shortDateTime(message.at)} · {({ dry_run: "Not emailed: email is not connected yet", sent: "Sent", received: "Received", failed: "Failed to send", delivered: "Delivered" } as Record<string, string>)[message.status] ?? message.status}</p>
                </article>
              ))}
            </div>
            <div className="px-4 pb-4">
              {deals.length > 1 && <nav aria-label="Project for this reply" className="flex flex-wrap gap-2 pb-2 text-sm">
                {deals.map(item => <Link key={item.id} aria-current={item.id === deal?.id ? "true" : undefined} className={item.id === deal?.id ? "font-semibold" : "underline"} href={`?c=${active.id}&project=${item.id}`}>{item.title} · {shortDate(item.event_date) || item.venue}</Link>)}
              </nav>}
              <ReplyBox key={deal?.id ?? active.id}
                contactId={active.id}
                templates={templates}
                deal={deal ? { id: deal.id, venue: deal.venue, eventDate: deal.event_date, packageName: deal.package_name, valueCents: deal.value_cents, depositCents: deal.deposit_cents } : null}
                packages={catalog.map((item) => ({ name: item.name, cents: item.price_cents, details: item.details }))}
              />
            </div>
          </section>
        ) : (
          <p className="hidden text-sm text-muted-foreground md:block">No conversations yet.</p>
        )}
      </div>
    </div>
  );
}
