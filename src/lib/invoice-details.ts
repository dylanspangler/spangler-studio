export type InvoiceItem = { name: string; unitCents: number; quantity: number };

export function invoiceTotals(items: InvoiceItem[], taxRate: number, cardFeeRate: number) {
  const subtotal = items.reduce((sum, item) => sum + item.unitCents * item.quantity, 0);
  const tax = Math.round(subtotal * Math.round(taxRate * 10_000) / 1_000_000);
  const cardFee = Math.round(subtotal * Math.round(cardFeeRate * 10_000) / 1_000_000);
  return { subtotal, tax, cardFee, total: subtotal + tax + cardFee };
}

export type InvoiceDetails = {
  items: InvoiceItem[];
  taxRate: number;
  cardFeeRate: number;
  notes: string;
};

export function validateInvoiceDetails(details: InvoiceDetails) {
  if (details.items.length < 1 || details.items.length > 30 ||
      details.items.some(item => !item.name.trim() || item.name.length > 160 ||
        !Number.isSafeInteger(item.unitCents) || item.unitCents < 0 ||
        !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 999)) {
    throw new Error("Enter a name, price and valid quantity for each item.");
  }
  if ([details.taxRate, details.cardFeeRate].some(rate => !Number.isFinite(rate) || rate < 0 || rate > 100)) {
    throw new Error("Enter percentages between 0 and 100.");
  }
  if (details.notes.length > 2000) throw new Error("Keep invoice notes under 2,000 characters.");
  const { total } = invoiceTotals(details.items, details.taxRate, details.cardFeeRate);
  if (!Number.isSafeInteger(total) || total <= 0 || total > 99_999_999) {
    throw new Error("Enter an invoice total from $0.01 to $999,999.99.");
  }
  return total;
}
