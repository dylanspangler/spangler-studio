import { invoiceTotals, type InvoiceDetails } from "@/lib/invoice-details";
import { formatMoney } from "@/lib/money";

export function InvoiceSummary({ invoice }: { invoice: {
  title: string;
  name: string;
  event_date?: string | null;
  venue?: string | null;
  due_at: string | null;
  amount_cents: number;
  details_json: string | null;
  status: string;
} }) {
  const details = invoice.details_json ? JSON.parse(invoice.details_json) as InvoiceDetails : null;
  const totals = details && invoiceTotals(details.items, details.taxRate, details.cardFeeRate);

  return (
    <article className="overflow-hidden rounded-xl border bg-card text-card-foreground">
      <header className="bg-[#14283f] px-5 py-6 text-white sm:px-7">
        <p className="text-sm text-slate-200">DS Wedding Films</p>
        <h1 className="invoice-heading mt-2 font-heading text-3xl">{invoice.title}</h1>
        <p className="mt-3 text-sm text-slate-200">Billed to {invoice.name}</p>
        {(invoice.event_date || invoice.venue) && <p className="text-sm text-slate-200">{[invoice.event_date, invoice.venue].filter(Boolean).join(" · ")}</p>}
      </header>
      <div className="space-y-5 px-5 py-6 sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{invoice.due_at ? `Due ${invoice.due_at.slice(0, 10)}` : "No due date"}</span>
          <span className="rounded-full bg-muted px-3 py-1 capitalize">{invoice.status}</span>
        </div>
        {details && (
          <ul className="divide-y border-y" aria-label="Invoice line items">
            {details.items.map((item, index) => (
              <li key={index} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-muted-foreground">{item.quantity} × {formatMoney(item.unitCents)}</p>
                </div>
                <span className="shrink-0 font-medium">{formatMoney(item.quantity * item.unitCents)}</span>
              </li>
            ))}
          </ul>
        )}
        <dl className="space-y-2 text-sm">
          {details && totals && <>
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(totals.subtotal)}</dd></div>
            {details.taxRate > 0 && <div className="flex justify-between"><dt>Sales tax ({details.taxRate}%)</dt><dd>{formatMoney(totals.tax)}</dd></div>}
            {details.cardFeeRate > 0 && <div className="flex justify-between"><dt>Card fee ({details.cardFeeRate}%)</dt><dd>{formatMoney(totals.cardFee)}</dd></div>}
          </>}
          <div className="flex justify-between border-t pt-3 text-xl font-semibold"><dt>Total</dt><dd>{formatMoney(invoice.amount_cents)}</dd></div>
        </dl>
        {details?.notes && <p className="whitespace-pre-wrap border-t pt-4 text-sm">{details.notes}</p>}
      </div>
    </article>
  );
}

export type InvoiceSummaryData = Parameters<typeof InvoiceSummary>[0]["invoice"];
