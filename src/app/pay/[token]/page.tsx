import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvoiceSummary, type InvoiceSummaryData } from "@/components/invoice-summary";
import { PayPanel } from "@/components/pay-panel";
import { ExperienceCheck } from "@/components/experience-check";
import { existingFeedback, isDepositInvoice } from "@/lib/feedback";
import { get } from "@/lib/db";
import { confirmStripeSession } from "@/lib/flows";
import { connectionValue } from "@/lib/connections";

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
  const stripeKey = await connectionValue("STRIPE_SECRET_KEY");
  if (query.session_id && stripeKey) {
    await confirmStripeSession(token, query.session_id).catch(() => null);
  }
  const invoice = await get<InvoiceSummaryData & { id: string; kind: string | null; pipeline_kind: string | null; ack_required: number; ack_at: string | null }>(
    `SELECT i.*, COALESCE(json_extract(ct.snapshot_json, '$.clientName'), trim(c.first_name || ' ' || c.last_name)) AS name,
       COALESCE(json_extract(ct.snapshot_json, '$.eventDate'), d.event_date) AS event_date,
       COALESCE(json_extract(ct.snapshot_json, '$.venue'), d.venue) AS venue, p.kind AS pipeline_kind
     FROM invoices i JOIN contacts c ON c.id = i.contact_id LEFT JOIN contracts ct ON ct.id=i.contract_id
       LEFT JOIN deals d ON d.id = i.deal_id LEFT JOIN pipelines p ON p.id = d.pipeline_id WHERE i.token = ?`,
    [token],
  );
  if (!invoice) notFound();
  const askExperience = invoice.status === "paid" && isDepositInvoice(invoice);
  const feedback = askExperience ? await existingFeedback(invoice.id) : null;
  return (
    <div className="min-h-screen bg-[#f6f4f1] px-4 py-8 sm:py-14">
      <div className="mx-auto max-w-2xl space-y-4">
      <InvoiceSummary invoice={invoice} brand={!invoice.pipeline_kind || invoice.pipeline_kind === "wedding" ? "DS Wedding Films" : "Spangler Media"} />
      <PayPanel
        token={token}
        status={invoice.status}
        stripeOn={Boolean(stripeKey)}
        termsRequired={Number(invoice.ack_required) === 1}
        acknowledgedAt={invoice.ack_at}
      />
      {askExperience ? <ExperienceCheck token={token} initial={feedback} wedding={!invoice.pipeline_kind || invoice.pipeline_kind === "wedding"} preview={process.env.STUDIO_STATIC_PREVIEW === "1"} /> : null}
      </div>
    </div>
  );
}
