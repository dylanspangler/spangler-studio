import Link from "next/link";
import { notFound } from "next/navigation";
import { InvoiceSummary, type InvoiceSummaryData } from "@/components/invoice-summary";
import { get } from "@/lib/db";
import { publicUrl } from "@/lib/mail";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const invoice = await get<InvoiceSummaryData & { token: string; contact_id: string }>(
    `SELECT i.*, COALESCE(json_extract(ct.snapshot_json, '$.clientName'), trim(c.first_name || ' ' || c.last_name)) AS name,
       json_extract(ct.snapshot_json, '$.eventDate') AS event_date, json_extract(ct.snapshot_json, '$.venue') AS venue
     FROM invoices i JOIN contacts c ON c.id = i.contact_id LEFT JOIN contracts ct ON ct.id=i.contract_id WHERE i.id = ?`, [id],
  );
  if (!invoice) notFound();
  const clientPath = `/pay/${invoice.token}`;
  const preview = process.env.STUDIO_STATIC_PREVIEW === "1";
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <Link href="/admin/invoices" className="underline">Back to invoices</Link>
        <Link href={`/admin/contacts/${invoice.contact_id}`} className="underline">Open {invoice.name}&apos;s contact</Link>
      </div>
      <InvoiceSummary invoice={invoice} />
      <section className="space-y-3 rounded-xl border bg-card p-4">
        <a href={clientPath} className="inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">View client invoice</a>
        {preview ? <p className="text-sm text-muted-foreground">Sample invoice. Payments are disabled in this preview.</p> : (
          <label className="grid gap-1 text-sm">Client invoice link
            <input className="w-full rounded-md border bg-background px-3 py-2" readOnly value={publicUrl(clientPath)} />
          </label>
        )}
      </section>
    </div>
  );
}
