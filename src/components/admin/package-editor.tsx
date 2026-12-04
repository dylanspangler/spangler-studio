"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatMoney } from "@/lib/money";

type Item = { id: string; name: string; kind: string; price_cents: number; details: string; active: number };
const groups = [
  ["wedding_package", "Wedding packages"],
  ["addon", "Add-ons"],
  ["real_estate", "Real estate drone tours"],
] as const;

export function PackageEditor({ items }: { items: Item[] }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<string | null>(null);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-3">
      {message && <p role="status" className="rounded-lg bg-sky-100 px-4 py-2 text-sm xl:col-span-3">{message}</p>}
      {groups.map(([kind, label]) => (
        <section key={kind} className="overflow-hidden rounded-xl border border-sky-200 bg-card shadow-sm">
          <h2 className="bg-[#dceef9] px-4 py-3 text-base font-semibold text-[#164565]">{label}</h2>
          {items.filter(item => item.kind === kind).map(item => (
            <details key={item.id} className="group border-t border-sky-100">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm hover:bg-sky-50 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1 break-words font-medium">{item.name}{item.active !== 1 && <span className="ml-2 text-xs text-slate-500">Inactive</span>}</span>
                <span className="rounded-md bg-sky-100 px-2 py-1 font-semibold text-[#164565]">{formatMoney(item.price_cents)}</span>
                <ChevronDown className="shrink-0 text-[#164565] transition-transform group-open:rotate-180" size={16} aria-hidden />
              </summary>
              <form data-preview-local="true" className="grid gap-3 border-t border-sky-100 bg-sky-50/50 p-4 sm:grid-cols-2" onSubmit={async event => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                setPending(item.id);
                setMessage("");
                try {
                  const response = await fetch("/api/admin/action", {
                    method: "POST", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "save-catalog", id: item.id, name: data.get("name"), details: data.get("details"),
                      priceCents: Math.round(Number(data.get("price")) * 100), active: data.get("active") === "on",
                    }),
                  });
                  const result = await response.json();
                  if (!response.ok) throw new Error(result.error || "Could not save.");
                  setMessage(`Saved ${data.get("name")}.`);
                  router.refresh();
                } catch (error) {
                  setMessage(error instanceof Error ? error.message : "Could not save.");
                } finally {
                  setPending(null);
                }
              }}>
                <label className="grid gap-1 text-sm sm:col-span-2">Name<Input name="name" defaultValue={item.name} required /></label>
                <label className="grid gap-1 text-sm">Price ($)<Input name="price" type="number" min="0" step="0.01" defaultValue={(item.price_cents / 100).toFixed(2)} required /></label>
                <label className="flex items-center gap-2 self-end py-2 text-sm"><input type="checkbox" name="active" defaultChecked={item.active === 1} /> Active</label>
                <label className="grid gap-1 text-sm sm:col-span-2">What’s included<Textarea name="details" defaultValue={item.details} rows={3} /></label>
                <Button type="submit" className="w-fit" disabled={pending !== null}>{pending === item.id ? "Saving…" : "Save package"}</Button>
              </form>
            </details>
          ))}
        </section>
      ))}
    </div>
  );
}
