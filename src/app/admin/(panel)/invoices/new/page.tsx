import Link from "next/link";
import { redirect } from "next/navigation";
import { DetailedInvoiceForm } from "@/components/admin/detailed-invoice-form";
import { isAdmin } from "@/lib/auth";
import { all } from "@/lib/db";
import { createInvoice } from "@/lib/flows";
import { validateInvoiceDetails } from "@/lib/invoice-details";

async function saveInvoice(_previous: string, form: FormData) {
  "use server";
  if (!(await isAdmin())) return "Sign in to create an invoice.";
  const text = (key: string) => String(form.get(key) ?? "").trim();
  const title = text("title");
  const dueDate = text("due");
  const contactId = text("contactId");
  if (!title || title.length > 160 || !contactId) return "Choose a contact and enter an invoice title.";
  const due = dueDate ? new Date(dueDate + "T00:00:00Z") : null;
  if (due && (!Number.isFinite(due.getTime()) || due.toISOString().slice(0, 10) !== dueDate)) return "Enter a valid due date.";
  const prices = form.getAll("price");
  const quantities = form.getAll("quantity");
  const details = {
    items: form.getAll("item").map((name, index) => ({
      name: String(name).trim(),
      unitCents: String(prices[index] ?? "").trim() ? Math.round(Number(prices[index]) * 100) : NaN,
      quantity: Number(quantities[index]),
    })),
    taxRate: form.has("addTax") ? Number(text("tax")) : 0,
    cardFeeRate: form.has("addFee") ? Number(text("fee")) : 0,
    notes: text("notes"),
  };
  try {
    validateInvoiceDetails(details);
  } catch (error) {
    return (error as Error).message;
  }
  let id: string;
  try {
    ({ id } = await createInvoice({ contactId, kind: "custom", status: "open", title, dueAt: due?.toISOString(), details }));
  } catch (error) {
    console.error("Detailed invoice creation failed", error);
    return "The invoice could not be created. Refresh the invoice list before trying again.";
  }
  redirect(`/admin/invoices/${id}`);
}

export default async function NewInvoicePage() {
  const [contacts, catalog] = await Promise.all([
    all<{ id: string; name: string }>("SELECT id, trim(first_name || ' ' || last_name) AS name FROM contacts ORDER BY first_name, last_name"),
    all<{ id: string; name: string; price_cents: number }>("SELECT id, name, price_cents FROM catalog_items WHERE active = 1 ORDER BY kind, name"),
  ]);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href="/admin/invoices" className="text-sm underline">Back to invoices</Link>
      <h1 className="font-heading text-3xl">Detailed invoice</h1>
      <DetailedInvoiceForm contacts={contacts} catalog={catalog} save={saveInvoice} preview={process.env.STUDIO_STATIC_PREVIEW === "1"} />
    </div>
  );
}
