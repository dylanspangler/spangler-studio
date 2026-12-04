"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { depositCents, formatMoney } from "@/lib/money";

export function EstimateBuilder({
  deals,
  catalog,
  initialDealId,
}: {
  deals: { id: string; title: string; contact: string }[];
  catalog: { id: string; name: string; kind: string; price_cents: number }[];
  initialDealId?: string;
}) {
  const router = useRouter();
  const [dealId, setDealId] = useState(initialDealId || deals[0]?.id || "");
  const [picked, setPicked] = useState<string[]>(() => {
    const wedding = catalog.find((item) => item.kind === "wedding_package");
    return wedding ? [wedding.id] : [];
  });
  const [deposit, setDeposit] = useState("");
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [pending, setPending] = useState(false);
  const total = useMemo(
    () => catalog.filter((item) => picked.includes(item.id)).reduce((sum, item) => sum + item.price_cents, 0),
    [catalog, picked],
  );

  const downPayment = deposit === "" ? depositCents(total) : Math.round(Number(deposit) * 100);

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border bg-card p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        const form = new FormData(event.currentTarget);
        try {
          const response = await fetch("/api/admin/action", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "create-estimate",
              dealId,
              catalogIds: picked,
              notes: form.get("notes"),
              depositCents: deposit === "" ? undefined : downPayment,
            }),
          });
          const data = (await response.json()) as { error?: string; token?: string };
          if (!response.ok || !data.token) {
            setError(data.error || "Could not send the estimate.");
            return;
          }
          setLink(`/estimate/${data.token}`);
          router.refresh();
        } catch {
          setError("Could not reach the studio. Check the sent estimates before trying again.");
        } finally {
          setPending(false);
        }
      }}
    >
      <h2 className="font-medium">Send an estimate</h2>
      <label className="text-sm">
        Deal
        <select className="mt-1 w-full rounded-md border bg-background px-3 py-2" value={dealId} onChange={(event) => setDealId(event.target.value)}>
          {deals.map((deal) => (
            <option key={deal.id} value={deal.id}>{deal.contact} — {deal.title}</option>
          ))}
        </select>
      </label>
      <div className="grid gap-2">
        {catalog.map((item) => (
          <label key={item.id} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={picked.includes(item.id)}
                onChange={(event) => {
                  setPicked((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id));
                }}
              />
              {item.name}
              <span className="text-muted-foreground">{item.kind.replaceAll("_", " ")}</span>
            </span>
            <span>{formatMoney(item.price_cents)}</span>
          </label>
        ))}
      </div>
      <label className="text-sm">
        Booking deposit (USD)
        <input className="mt-1 w-full rounded-md border bg-background px-3 py-2" type="number"
          min="0.01" max={total / 100} step="0.01" placeholder={String(depositCents(total) / 100)}
          value={deposit} onChange={(event) => setDeposit(event.target.value)} />
      </label>
      <p className="text-sm">Total {formatMoney(total)} · Deposit {formatMoney(downPayment)} · Balance {formatMoney(total - downPayment)}</p>
      <Textarea name="notes" rows={3} placeholder="Note for you. The client sees the line items and the total." />
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
      {link ? <p className="text-sm">Client link: <a className="underline" href={link}>{link}</a></p> : null}
      <Button type="submit" disabled={pending || !dealId}>{pending ? "Sending…" : "Send estimate"}</Button>
    </form>
  );
}
