"use client";

import { useState } from "react";

export function EstimateAccept({
  token,
  accepted,
  contractToken = null,
  invoiceToken = null,
}: {
  token: string;
  accepted: boolean;
  contractToken?: string | null;
  invoiceToken?: string | null;
}) {
  const [state, setState] = useState<{ contractToken: string | null; invoiceToken: string | null } | null>(
    accepted ? { contractToken, invoiceToken } : null,
  );
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function accept() {
    setPending(true);
    setError("");
    const response = await fetch("/api/estimates/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const data = (await response.json()) as { error?: string; contractToken?: string | null; invoiceToken?: string | null };
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Could not accept this estimate.");
      return;
    }
    if (data.contractToken) {
      window.location.href = `/sign/${data.contractToken}`;
      return;
    }
    setState({ contractToken: data.contractToken ?? null, invoiceToken: data.invoiceToken ?? null });
  }

  if (state) {
    return (
      <div className="flex flex-col gap-3 text-sm">
        <p>Accepted. You can sign the agreement and then review your deposit invoice.</p>
        {state.contractToken ? <a className="underline" href={`/sign/${state.contractToken}`}>Read and sign the agreement</a> : <p>Contact Dylan for your agreement link.</p>}
        {state.invoiceToken ? <a className="underline" href={`/pay/${state.invoiceToken}`}>Pay the booking deposit</a> : null}
      </div>
    );
  }

  return (
    <div>
      <button type="button" onClick={() => void accept()} disabled={pending} className="bg-black px-4 py-3 text-sm text-white disabled:opacity-60">
        {pending ? "Saving…" : "Accept this estimate"}
      </button>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
