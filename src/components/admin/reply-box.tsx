"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function ReplyBox({
  contactId,
  templates = [],
  deal = null,
  packages = [],
}: {
  contactId: string;
  templates?: { name: string; subject: string; body: string }[];
  deal?: { id: string; kind?: "wedding" | "business" | "realestate"; venue: string; eventDate: string; packageName: string; valueCents: number; depositCents?: number | null } | null;
  packages?: { name: string; cents: number; details: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [asking, setAsking] = useState(false);
  const [total, setTotal] = useState(deal && deal.valueCents ? String(deal.valueCents / 100) : "");
  const initialDeposit = deal?.depositCents ?? Math.round((deal?.valueCents ?? 0) / 2);
  const [deposit, setDeposit] = useState(deal?.valueCents ? String(initialDeposit / 100) : "");
  const remainder = total && deposit ? ((Math.round(Number(total) * 100) - Math.round(Number(deposit) * 100)) / 100).toFixed(2) : "";
  const [packageChoice, setPackageChoice] = useState(deal?.packageName || packages[0]?.name || "__custom");
  const [customItems, setCustomItems] = useState("");
  const kind = deal?.kind ?? "wedding";
  const realtor = kind === "realestate";
  const sendLabel = realtor ? "Send booking invoice" : "Send agreement";

  function applyTotal(value: string) {
    setTotal(value);
    const amount = Number(value.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(amount)) return;
    const half = Math.round(amount * 50) / 100;
    setDeposit(String(half));

  }

  return (
    <form
      className="flex flex-col gap-2 border-t pt-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        setNote("");
        try {
          const response = await fetch("/api/admin/action", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "send-reply",
              contactId,
              dealId: deal?.id,
              subject,
              body,
            }),
          });
          const data = (await response.json()) as { error?: string; status?: string };
          if (!response.ok || data.status === "failed") {
            setError(data.error || "Could not send.");
            return;
          }
          setNote(data.status === "dry_run" ? "Logged as a dry run. Nothing was emailed." : "Sent.");
          setSubject("");
          setBody("");
          router.refresh();
        } catch {
          setError("Could not confirm delivery. Check the conversation before retrying.");
        } finally {
          setPending(false);
        }
      }}
    >
      {deal && !asking ? (
        <Button type="button" variant="outline" className="self-start" onClick={() => { setAsking(true); setError(""); setNote(""); }}>
          {sendLabel}…
        </Button>
      ) : null}
      {templates.length ? (
        <label className="text-sm">
          Insert template
          <select
            className="mt-1 w-full rounded-md border bg-background px-3 py-2"
            defaultValue=""
            onChange={(event) => {
              const found = templates.find((item) => item.name === event.target.value);
              if (!found) return;
              if (found.name === "Wedding Contract") {
                setAsking(true);
                return;
              }
              setAsking(false);
              setSubject(found.subject);
              setBody(found.body);
            }}
          >
            <option value="">Choose a template</option>
            {templates.map((item) => (
              <option key={item.name} value={item.name}>{item.name}</option>
            ))}
          </select>
        </label>
      ) : null}
      {asking ? (
        <div className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">{sendLabel}</p>
            <button type="button" className="text-sm underline" onClick={() => setAsking(false)}>Close</button>
          </div>
          <p className="text-sm text-muted-foreground">
            {realtor
              ? `Property ${deal?.venue || "not on the deal yet"}. Shoot date ${deal?.eventDate || "not on the deal yet"}. The client reads the short service terms, ticks “I acknowledge”, and pays the full price.`
              : `${kind === "business" ? "Location" : "Venue"} ${deal?.venue || "not on the deal yet"}. ${kind === "business" ? "Shoot" : "Wedding"} date ${deal?.eventDate || "not on the deal yet"}. Both fill in at the top of the ${kind === "business" ? "production agreement" : "contract"}.`}
          </p>
          <label className="text-sm">Total payment
            <Input aria-label="Total" value={total} onChange={(event) => applyTotal(event.target.value)} inputMode="decimal" />
          </label>
          <label className="text-sm">Package
            <select
              className="mt-1 w-full rounded-md border bg-background px-3 py-2"
              value={packageChoice}
              onChange={(event) => {
                const name = event.target.value;
                setPackageChoice(name);
                const found = packages.find((item) => item.name === name);
                if (found) applyTotal(String(found.cents / 100));
              }}
            >
              {packages.map((item) => (
                <option key={item.name} value={item.name}>{item.name} · ${item.cents / 100}</option>
              ))}
              <option value="__custom">{packages.length ? "Custom package or items" : "Describe the package"}</option>
            </select>
          </label>
          {packageChoice === "__custom" ? (
            <Input aria-label="What is included" value={customItems} onChange={(event) => setCustomItems(event.target.value)} placeholder="What is included" />
          ) : null}
          {realtor ? null : <>
          <label className="text-sm">Deposit, due on signing
            <Input value={deposit} onChange={(event) => setDeposit(event.target.value)} inputMode="decimal" />
          </label>
          <label className="text-sm">Second payment, the rest
            <Input value={remainder} readOnly inputMode="decimal" />
          </label>
          </>}
          <Button
            type="button"
            disabled={pending || !deal}
            onClick={async () => {
              if (!deal) {
                setError("This contact has no deal yet.");
                return;
              }
              setPending(true);
              setError("");
              const chosen = packages.find((item) => item.name === packageChoice);
              try {
                const response = await fetch("/api/admin/action", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: realtor ? "send-realtor-invoice" : "send-contract-priced",
                    dealId: deal.id,
                    total,
                    deposit: realtor ? total : deposit,
                    packageName: packageChoice === "__custom" ? (customItems || "Custom") : packageChoice,
                    packageDetails: packageChoice === "__custom" ? customItems : (chosen?.details || ""),
                  }),
                });
                const data = (await response.json()) as { error?: string; token?: string; invoiceToken?: string };
                if (!response.ok) {
                  setError(data.error || (realtor ? "Could not send the invoice." : "Could not send the agreement."));
                  return;
                }
                setAsking(false);
                setNote(data.invoiceToken ? `Booking invoice sent: /pay/${data.invoiceToken}` : data.token ? `Agreement ready at /sign/${data.token}` : "Agreement sent.");
                router.refresh();
              } catch {
                setError("Could not confirm whether the agreement was created. Check Contracts before retrying.");
              } finally {
                setPending(false);
              }
            }}
          >
            {pending ? "Sending…" : sendLabel}
          </Button>
        </div>
      ) : null}
      <Input name="subject" placeholder="Subject" value={subject} onChange={(event) => setSubject(event.target.value)} />
      <Textarea name="body" rows={6} placeholder="Write to this client" required value={body} onChange={(event) => setBody(event.target.value)} />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Send reply"}</Button>
    </form>
  );
}
