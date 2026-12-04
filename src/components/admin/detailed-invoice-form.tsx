"use client";

import { useActionState, useState } from "react";
import { invoiceTotals, validateInvoiceDetails } from "@/lib/invoice-details";
import { InvoiceSummary, type InvoiceSummaryData } from "@/components/invoice-summary";
import { formatMoney } from "@/lib/money";

const input = "h-10 w-full rounded-md border bg-background px-3";
const field = "grid content-start gap-1 text-sm";
type Item = { id: number; name: string; price: string; quantity: string };

export function DetailedInvoiceForm({ contacts, catalog, save, preview }: {
  contacts: { id: string; name: string }[];
  catalog: { id: string; name: string; price_cents: number }[];
  preview: boolean;
  save: (previous: string, form: FormData) => Promise<string>;
}) {
  const [error, action, pending] = useActionState(save, "");
  const [sample, setSample] = useState<InvoiceSummaryData>();
  const [sampleError, setSampleError] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [sequence, setSequence] = useState(1);
  const [addTax, setAddTax] = useState(false);
  const [addFee, setAddFee] = useState(false);
  const [tax, setTax] = useState("");
  const [fee, setFee] = useState("");
  const lineItems = items.map(item => ({
    name: item.name,
    unitCents: Math.round((Number(item.price) || 0) * 100),
    quantity: Number(item.quantity) || 0,
  }));
  const taxRate = addTax ? Number(tax) || 0 : 0;
  const cardFeeRate = addFee ? Number(fee) || 0 : 0;
  const totals = invoiceTotals(lineItems, taxRate, cardFeeRate);

  function addItem(name = "", price = "") {
    setItems(current => [...current, { id: sequence, name, price, quantity: "1" }]);
    setSequence(sequence + 1);
  }

  function updateItem(id: number, change: Partial<Item>) {
    setItems(current => current.map(item => item.id === id ? { ...item, ...change } : item));
  }

  return (
    <>
    {sample && (
      <div className="space-y-4">
        <button type="button" className="text-sm underline" onClick={() => setSample(undefined)}>Back to editor</button>
        <InvoiceSummary invoice={sample} />
        <p className="text-sm text-muted-foreground">Sample invoice preview. Payments are disabled.</p>
      </div>
    )}
    <form hidden={Boolean(sample)} action={action} data-invoice-preview={preview ? "true" : undefined} onSubmit={preview ? event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const details = { items: lineItems, taxRate, cardFeeRate, notes: String(form.get("notes") || "").trim() };
      try {
        validateInvoiceDetails(details);
        setSampleError("");
        setSample({
          title: String(form.get("title")).trim(),
          name: contacts.find(contact => contact.id === form.get("contactId"))?.name ?? "",
          due_at: String(form.get("due") || "") || null,
          amount_cents: totals.total,
          status: "open",
          details_json: JSON.stringify(details),
        });
      } catch (error) {
        setSampleError((error as Error).message);
      }
    } : undefined} className="space-y-6 rounded-xl border bg-card p-4 sm:p-6">
      <div className="grid gap-4 md:grid-cols-[1fr_1.4fr_11rem]">
        <label className={field}>Client<select required name="contactId" className={input}>
          <option value="">Choose a contact</option>
          {contacts.map(contact => <option key={contact.id} value={contact.id}>{contact.name}</option>)}
        </select></label>
        <label className={field}>Invoice title<input name="title" defaultValue="Invoice" required maxLength={160} className={input} /></label>
        <label className={field}>Due date<input name="due" type="date" className={input} /></label>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Items and packages</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Add a catalog item or package" value="" disabled={items.length >= 30 || !catalog.length}
            className="h-10 max-w-full rounded-md border bg-background px-3"
            onChange={event => {
              const item = catalog.find(entry => entry.id === event.target.value);
              if (item) addItem(item.name, (item.price_cents / 100).toFixed(2));
            }}>
            <option value="">Add from catalog</option>
            {catalog.map(item => <option key={item.id} value={item.id}>{item.name} · {formatMoney(item.price_cents)}</option>)}
          </select>
          <button type="button" disabled={items.length >= 30} onClick={() => addItem()} className="rounded-md border px-3 py-2 text-sm hover:bg-muted">Add custom item</button>
        </div>
        {items.map((item, index) => (
          <div key={item.id} className="grid grid-cols-2 items-end gap-3 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_6rem_8rem_auto]">
            <label className={field + " col-span-2 sm:col-span-1"}>Item {index + 1}<input name="item" required maxLength={160} className={input} value={item.name} onChange={e => updateItem(item.id, { name: e.target.value })} /></label>
            <label className={field}>Quantity<input name="quantity" required type="number" min="1" max="999" className={input} value={item.quantity} onChange={e => updateItem(item.id, { quantity: e.target.value })} /></label>
            <label className={field}>Unit price ($)<input name="price" required type="number" min="0" step="0.01" className={input} value={item.price} onChange={e => updateItem(item.id, { price: e.target.value })} /></label>
            <button type="button" className="h-10 text-sm underline" aria-label={`Remove item ${index + 1}`} onClick={() => setItems(current => current.filter(row => row.id !== item.id))}>Remove</button>
          </div>
        ))}
      </section>
      <div className="grid gap-5 border-t pt-5 md:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Taxes and fees</h2>
          <p className="text-sm text-muted-foreground">Each selected percentage applies to the item subtotal.</p>
          <label className="flex items-center gap-2 text-sm"><input name="addTax" type="checkbox" checked={addTax} onChange={e => setAddTax(e.target.checked)} /> Add sales tax</label>
          {addTax && <label className={field}>Sales tax (%)<input name="tax" required type="number" min="0" max="100" step="0.0001" className={input} value={tax} onChange={e => setTax(e.target.value)} /></label>}
          <label className="flex items-center gap-2 text-sm"><input name="addFee" type="checkbox" checked={addFee} onChange={e => setAddFee(e.target.checked)} /> Add card fee</label>
          {addFee && <label className={field}>Card fee (%)<input name="fee" required type="number" min="0" max="100" step="0.0001" className={input} value={fee} onChange={e => setFee(e.target.value)} /></label>}
        </div>
        <dl aria-live="polite" className="self-start space-y-2 rounded-xl bg-muted/60 p-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(totals.subtotal)}</dd></div>
          {addTax && <div className="flex justify-between"><dt>Sales tax</dt><dd>{formatMoney(totals.tax)}</dd></div>}
          {addFee && <div className="flex justify-between"><dt>Card fee</dt><dd>{formatMoney(totals.cardFee)}</dd></div>}
          <div className="flex justify-between border-t pt-2 text-lg font-semibold"><dt>Total</dt><dd>{formatMoney(totals.total)}</dd></div>
        </dl>
      </div>
      <label className={field}>Notes for the client<textarea name="notes" maxLength={2000} rows={3} className="rounded-md border bg-background p-3" /></label>
      {(error || sampleError) && <p role="alert" className="text-sm text-red-700">{error || sampleError}</p>}
      <button disabled={pending || totals.total <= 0} className="rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50">{pending ? "Creating…" : preview ? "Preview invoice" : "Create invoice"}</button>
    </form>
    </>
  );
}
