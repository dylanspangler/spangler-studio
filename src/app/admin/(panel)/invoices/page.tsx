import Link from "next/link";
import { shortDate } from "@/lib/dates";
import { all } from "@/lib/db";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

function label(status: string, dueAt: string | null) {
  if (status === "paid") return "paid";
  if (status === "draft") return "draft";
  if (dueAt && new Date(dueAt).getTime() < Date.now()) return "overdue";
  return status;
}

export default async function InvoicesPage() {
  const invoices = await all<{
    id: string;
    title: string;
    amount_cents: number;
    status: string;
    due_at: string | null;
    contact_id: string;
    name: string;
  }>(
    `SELECT i.id, i.title, i.amount_cents, i.status, i.due_at, i.contact_id,
            c.first_name || ' ' || c.last_name AS name
     FROM invoices i JOIN contacts c ON c.id = i.contact_id
     ORDER BY i.created_at DESC`,
  );
  const contacts = await all<{ id: string; name: string }>(
    "SELECT id, first_name || ' ' || last_name AS name FROM contacts ORDER BY first_name",
  );
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-3xl">Invoices</h1>
        <p className="text-sm text-muted-foreground">Create an invoice or open an existing one to review and share it.</p>
      </div>
      <CreateInvoice contacts={contacts} />
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Client</th>
              <th className="px-3 py-2">Amount</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Due</th>
              <th className="px-3 py-2">Invoice</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id} className="record-row border-t">
                <td className="px-3 py-2">
                  <Link className="record-contact font-medium hover:underline" href={`/admin/contacts/${invoice.contact_id}`}>{invoice.name}</Link>
                  <div className="text-xs text-muted-foreground">{invoice.title}</div>
                </td>
                <td className="px-3 py-2">{formatMoney(invoice.amount_cents)}</td>
                <td className="px-3 py-2 capitalize">{label(invoice.status, invoice.due_at)}</td>
                <td className="px-3 py-2">{invoice.due_at ? shortDate(invoice.due_at) : "—"}</td>
                <td className="px-3 py-2"><Link className="record-open underline" href={`/admin/invoices/${invoice.id}`} aria-label={`View invoice for ${invoice.name}`}>View invoice</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CreateInvoice({ contacts }: { contacts: { id: string; name: string }[] }) {
  return (
    <form
      className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-4"
      action={async (formData) => {
        "use server";
        const { isAdmin } = await import("@/lib/auth");
        const { createInvoice } = await import("@/lib/flows");
        const { redirect } = await import("next/navigation");
        if (!(await isAdmin())) redirect("/admin/login");
        const kind = String(formData.get("kind") || "deposit");
        const invoice = await createInvoice({
          status: "open",
          contactId: String(formData.get("contactId")),
          kind: kind === "balance" || kind === "custom" ? kind : "deposit",
          amountCents: Math.round(Number(formData.get("amount") || 0) * 100),
          dueAt: formData.get("due") ? new Date(String(formData.get("due"))).toISOString() : undefined,
        });
        redirect(`/admin/invoices/${invoice.id}`);
      }}
    >
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        Contact
        <select name="contactId" required className="h-10 rounded-md border bg-background px-2">
          {contacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Type
        <select name="kind" className="h-10 rounded-md border bg-background px-2">
          <option value="deposit">Booking deposit</option>
          <option value="balance">Balance</option>
          <option value="custom">Custom</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Custom amount
        <input name="amount" type="number" min="0" step="0.01" placeholder="Only for custom" className="h-10 rounded-md border bg-background px-2" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Due date
        <input name="due" type="date" className="h-10 rounded-md border bg-background px-2" />
      </label>
      <button className="h-10 rounded-md bg-primary px-4 text-sm text-primary-foreground sm:col-span-2">Create invoice</button>
      <Link href="/admin/invoices/new" className="flex min-h-10 items-center justify-center rounded-md border px-4 text-sm font-medium hover:bg-muted">More details</Link>
    </form>
  );
}
