import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { AgreementSnapshot } from "@/lib/agreement-snapshot";
import { EstimateAccept } from "@/components/estimate-accept";
import { all, get } from "@/lib/db";
import { depositCents, formatMoney } from "@/lib/money";
import { clientDate, clientDetails } from "@/lib/dates";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Your wedding film estimate" } };

export default async function EstimatePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const estimate = await get<{
    id: string;
    title: string;
    notes: string;
    sent_at:string|null;
    status: string;
    total_cents: number;
    pricing_json: string | null;
    contact_id: string;
    deal_id: string;
  }>("SELECT * FROM estimates WHERE token = ?", [token]);
  if (!estimate) notFound();
  const pricing = estimate.pricing_json ? JSON.parse(estimate.pricing_json) as { depositCents: number; document?: AgreementSnapshot } : null;
  const deposit = pricing?.depositCents ?? depositCents(estimate.total_cents);
  const contact = await get<{ first_name: string }>("SELECT first_name FROM contacts WHERE id = ?", [estimate.contact_id]);
  // Estimates sent before descriptions were saved on their lines borrow the current catalog description.
  const lines = await all<{ id: string; name: string; amount_cents: number; quantity: number; details: string }>(
    `SELECT l.id, l.name, l.amount_cents, l.quantity,
       COALESCE(NULLIF(l.details, ''), (SELECT c.details FROM catalog_items c WHERE c.name = l.name LIMIT 1), '') AS details
     FROM estimate_lines l WHERE l.estimate_id = ?`,
    [estimate.id],
  );
  const contract = await get<{ token: string }>(
    "SELECT token FROM contracts WHERE estimate_id=? OR (estimate_id IS NULL AND deal_id=?) ORDER BY estimate_id IS NULL, created_at DESC LIMIT 1",
    [estimate.id, estimate.deal_id],
  );
  const invoice = await get<{ token: string }>(
    "SELECT i.token FROM invoices i JOIN contracts c ON c.id=i.contract_id WHERE c.token=? AND i.kind='deposit' ORDER BY i.created_at DESC LIMIT 1",
    [contract?.token ?? null],
  );
  return (
    <main className="estimate-canvas"><article className="estimate-sheet">
        <header className="estimate-masthead"><span>DS Wedding Films</span><span>Estimate</span></header>
        <section className="estimate-intro"><h1>{estimate.title}</h1>
          <p>Prepared for {pricing?.document?.clientName || contact?.first_name || "you"}{estimate.sent_at && " · "+new Date(estimate.sent_at).toLocaleDateString("en-US",{timeZone:"America/New_York",month:"long",day:"numeric",year:"numeric"})}</p>
          {pricing?.document && <p>{[clientDate(pricing.document.eventDate), pricing.document.venue].filter(Boolean).join(" · ")}</p>}
        </section>
        <h2 className="estimate-subhead">Your collection</h2>
        <ul className="estimate-lines">{lines.map(line=><li key={line.id}><span>{line.name}{line.quantity>1 && ` × ${line.quantity}`}{clientDetails(line.details) && <small className="mt-1 block text-[0.92em] leading-snug opacity-75">{clientDetails(line.details)}</small>}</span><strong>{formatMoney(line.amount_cents*line.quantity)}</strong></li>)}</ul>
        <div className="estimate-total"><span>Estimate total</span><strong>{formatMoney(estimate.total_cents)}</strong></div>
        <p className="estimate-deposit">A booking deposit of <strong>{formatMoney(deposit)}</strong> holds your date. Remaining balance <strong>{formatMoney(estimate.total_cents - deposit)}</strong>.</p>
        {estimate.notes && <section className="estimate-notes"><h2 className="estimate-subhead">Notes from Dylan</h2><p>{estimate.notes}</p></section>}
        <div className="estimate-next">
          <EstimateAccept
            token={token}
            accepted={estimate.status === "accepted"}
            contractToken={contract?.token}
            invoiceToken={invoice?.token}
          />
        </div>
      </article>
    </main>
  );
}
