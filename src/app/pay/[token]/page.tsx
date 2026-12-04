import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvoiceSummary, type InvoiceSummaryData } from "@/components/invoice-summary";
import { PayPanel } from "@/components/pay-panel";
import { get } from "@/lib/db";
import { confirmStripeSession } from "@/lib/flows";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: { absolute: "Client invoice" } };

export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  if (query.session_id && process.env.STRIPE_SECRET_KEY) {
    await confirmStripeSession(token, query.session_id).catch(() => null);
  }
  const invoice = await get<InvoiceSummaryData>(
    `SELECT i.*, COALESCE(json_extract(ct.snapshot_json, '$.clientName'), trim(c.first_name || ' ' || c.last_name)) AS name,
       json_extract(ct.snapshot_json, '$.eventDate') AS event_date, json_extract(ct.snapshot_json, '$.venue') AS venue
     FROM invoices i JOIN contacts c ON c.id = i.contact_id LEFT JOIN contracts ct ON ct.id=i.contract_id WHERE i.token = ?`,
    [token],
  );
  if (!invoice) notFound();
  return (
    <div className="min-h-screen bg-[#f6f4f1] px-4 py-8 sm:py-14">
      <div className="mx-auto max-w-2xl space-y-4">
      <InvoiceSummary invoice={invoice} />
      <PayPanel
        token={token}
        status={invoice.status}
        stripeOn={Boolean(process.env.STRIPE_SECRET_KEY)}
      />
      </div>
    </div>
  );
}
