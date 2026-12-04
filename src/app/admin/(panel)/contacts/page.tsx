import Link from "next/link";
import { shortDate } from "@/lib/dates";
import { ImportForm } from "@/components/admin/import-form";
import { all, contactName, parseTags, type ContactRow } from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export const dynamic = "force-dynamic";

const sorts = [
  { id: "recent", label: "Recent" },
  { id: "wedding", label: "Wedding date" },
  { id: "added", label: "Date added" },
  { id: "name", label: "ABC" },
] as const;

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string }> }) {
  const { q = "", sort = "recent" } = await searchParams;
  const like = `%${q.trim()}%`;
  const order = sort === "name"
    ? "c.last_name COLLATE NOCASE, c.first_name COLLATE NOCASE"
    : sort === "added"
      ? "c.created_at DESC"
      : sort === "wedding"
        ? "CASE WHEN d.event_date IS NULL OR d.event_date = '' THEN 1 ELSE 0 END, d.event_date ASC"
        : "c.updated_at DESC";
  const contacts = await all<ContactRow & { event_date: string | null }>(
    `SELECT c.*, (
       SELECT event_date FROM deals WHERE contact_id = c.id AND event_date != '' ORDER BY event_date ASC LIMIT 1
     ) AS event_date
     FROM contacts c
     LEFT JOIN deals d ON d.id = (
       SELECT id FROM deals WHERE contact_id = c.id ORDER BY updated_at DESC LIMIT 1
     )
     ${q.trim() ? "WHERE c.first_name LIKE ? OR c.last_name LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR c.company LIKE ?" : ""}
     ORDER BY ${order}`,
    q.trim() ? [like, like, like, like, like] : [],
  );
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-heading text-3xl">Contacts</h1>
        <p className="text-sm text-muted-foreground">{contacts.length} shown</p>
      </div>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Sort contacts" className="inline-grid grid-cols-[auto_auto_auto_auto] rounded-lg border bg-card p-0.5">
          {sorts.map(item => (
            <Link key={item.id} href={`/admin/contacts?sort=${item.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              aria-current={sort === item.id ? "true" : undefined}
              className={`inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-md px-2 text-xs font-medium sm:px-3 ${sort === item.id ? "bg-primary text-primary-foreground" : "hover:bg-sky-50"}`}>
              {item.label}
            </Link>
          ))}
        </nav>
        <form className="flex w-full gap-2 sm:w-auto">
          <input type="hidden" name="sort" value={sort} />
          <Input name="q" aria-label="Search contacts" defaultValue={q} placeholder="Search name, email, phone" />
          <button className="rounded-md bg-primary px-3 text-sm text-primary-foreground">Search</button>
        </form>
      </div>
      {contacts.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No contacts match</EmptyTitle>
            <EmptyDescription>Try another search, or import a CSV.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Phone</th>
                <th className="px-3 py-2 font-medium">Tags</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((contact) => (
                <tr key={contact.id} className="border-b last:border-0">
                  <td className="px-3 py-2">
                    <Link href={`/admin/contacts/${contact.id}`} className="font-medium hover:underline">{contactName(contact)}</Link>
                    {contact.company ? <div className="text-xs text-muted-foreground">{contact.company}</div> : null}
                  </td>
                  <td className="px-3 py-2">
                    <Link className="underline" href={`/admin/conversations?c=${contact.id}`}>{contact.email}</Link>
                    {sort === "wedding" && contact.event_date ? <div className="text-xs text-muted-foreground">{shortDate(contact.event_date)}</div> : null}
                  </td>
                  <td className="px-3 py-2">{contact.phone}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {parseTags(contact.tags).map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        </div>
      )}
      <section className="rounded-xl border bg-card p-4">
        <h2 className="font-medium">Import CSV</h2>
        <p className="mt-1 mb-3 text-sm text-muted-foreground">Load a VidLead export here. The file is not saved into git, and nobody is emailed.</p>
        <ImportForm />
      </section>
    </div>
  );
}
