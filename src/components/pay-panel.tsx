"use client";

import { useState } from "react";
import { realtorTerms } from "@/lib/terms";

export function PayPanel({
  token,
  status,
  stripeOn,
  termsRequired = false,
  acknowledgedAt = null,
}: {
  token: string;
  status: string;
  stripeOn: boolean;
  termsRequired?: boolean;
  acknowledgedAt?: string | null;
}) {
  const paid = status === "paid";
  const needsTerms = termsRequired && !acknowledgedAt && !paid;
  const [agreed, setAgreed] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const offline = !stripeOn && process.env.NODE_ENV === "production";

  async function acknowledgeOnly() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/invoices/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, acknowledged: agreed, acknowledgeOnly: true }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "That did not go through. Please try again.");
      setAcknowledged(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : "That did not go through. Please try again.");
    } finally {
      setPending(false);
    }
  }
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function pay() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/invoices/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...(stripeOn ? {} : { mock: true }), ...(needsTerms ? { acknowledged: agreed } : {}) }),
      });
      const data = (await response.json()) as { error?: string; url?: string | null; mode?: string; paid?: boolean };
      if (!response.ok) throw new Error(data.error || "Payment could not start.");
      if (data.url) {
        window.location.href = data.url;
      } else if (data.paid || data.mode === "paid") {
        window.location.href = `/confirmed/${token}`;
      } else {
        throw new Error("Payment could not start.");
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Payment could not start.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="rounded-xl border bg-white p-5 text-neutral-800">
      {paid ? (
        <p className="text-sm font-medium">This invoice has been paid.</p>
      ) : status === "cancelled" || status === "void" ? (
        <p className="text-sm">This invoice was replaced. Use the newest link Dylan sent you.</p>
      ) : (
        <>
        {needsTerms ? (
          <div className="mb-4">
            <details className="group rounded-lg border border-[#0c5270]/25 bg-[#f4f8fb]">
              <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-[#0c5270] [&::-webkit-details-marker]:hidden">
                Service terms <span className="font-normal text-neutral-600">· tap to read</span>
                <span aria-hidden className="float-right transition-transform group-open:rotate-180">⌄</span>
              </summary>
              <dl className="space-y-3 border-t border-[#0c5270]/15 px-4 py-3 text-sm leading-6">
                {realtorTerms.map(term => (
                  <div key={term.title}><dt className="font-semibold">{term.title}</dt><dd className="text-neutral-700">{term.text}</dd></div>
                ))}
              </dl>
            </details>
            <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#0c5270]" checked={agreed} onChange={event => setAgreed(event.target.checked)} />
              <span>I have read and acknowledge the service terms.</span>
            </label>
          </div>
        ) : termsRequired && acknowledgedAt ? (
          <p className="mb-3 text-sm text-neutral-600">Service terms acknowledged.</p>
        ) : null}
        {offline ? (
          acknowledged || (termsRequired && acknowledgedAt) ? (
            <p role="status" className="success-rise text-sm font-medium text-[#0c5270]">Thank you. Dylan will send you payment details for Zelle or Apple Pay.</p>
          ) : needsTerms ? (
            <button type="button" onClick={acknowledgeOnly} disabled={pending || !agreed} className="rounded-md bg-[#0c5270] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0a4560] disabled:cursor-not-allowed disabled:opacity-50">
              {pending ? "Working…" : "Confirm and request payment details"}
            </button>
          ) : (
            <p className="text-sm">Contact the studio for payment instructions.</p>
          )
        ) : <button type="button" onClick={pay} disabled={pending || (needsTerms && !agreed)} className="rounded-md bg-[#0c5270] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0a4560] disabled:cursor-not-allowed disabled:opacity-50">
          {pending ? "Working…" : stripeOn ? "Pay with card" : "Mark paid (test mode)"}
        </button>}
        </>
      )}
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
