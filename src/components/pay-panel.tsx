"use client";

import { useState } from "react";

export function PayPanel({
  token,
  status,
  stripeOn,
}: {
  token: string;
  status: string;
  stripeOn: boolean;
}) {
  const paid = status === "paid";
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function pay() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/invoices/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(stripeOn ? { token } : { token, mock: true }),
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
      ) : !stripeOn && process.env.NODE_ENV === "production" ? (
        <p className="text-sm">Contact the studio for payment instructions.</p>
      ) : (
        <button type="button" onClick={pay} disabled={pending} className="rounded-md bg-[#14283f] px-5 py-3 text-sm text-white disabled:opacity-60">
          {pending ? "Working…" : stripeOn ? "Pay with card" : "Mark paid (test mode)"}
        </button>
      )}
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
