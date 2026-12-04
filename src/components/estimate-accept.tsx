"use client";

import { useState } from "react";
import { SuccessMoment } from "./success-moment";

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
  const [celebrate, setCelebrate] = useState(false);

  async function accept() {
    setPending(true);
    setError("");
    let response: Response, data: { error?: string; contractToken?: string | null; invoiceToken?: string | null };
    try {
      response = await fetch("/api/estimates/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      data = (await response.json().catch(() => ({}))) as typeof data;
    } catch {
      setPending(false);
      setError("The connection dropped before this was saved. Check your internet and try again.");
      return;
    }
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Could not accept this estimate.");
      return;
    }
    setState({ contractToken: data.contractToken ?? null, invoiceToken: data.invoiceToken ?? null });
    setCelebrate(true);
  }

  if (state) {
    const payOnly = !state.contractToken && Boolean(state.invoiceToken);
    return (
      <div className="flex flex-col gap-3 text-sm">
        {celebrate ? (
          <SuccessMoment
            title="Estimate accepted"
            message={payOnly
              ? "Thank you. Last step: read the short service terms and pay to lock in your shoot."
              : state.contractToken
                ? "Thank you. Next is your agreement: read it over and sign, then your deposit holds the date."
                : "Thank you. Dylan will send your agreement next."}
            next={payOnly
              ? { href: `/pay/${state.invoiceToken}`, label: "Review terms and pay", autoSeconds: 5 }
              : state.contractToken ? { href: `/sign/${state.contractToken}`, label: "Review and sign the agreement", autoSeconds: 5 } : undefined}
            onClose={() => setCelebrate(false)}
            closeLabel={state.contractToken || payOnly ? "Stay on the estimate" : "Done"}
          />
        ) : null}
        {payOnly ? <>
          <p>Accepted. Your booking invoice is ready.</p>
          <a className="underline" href={`/pay/${state.invoiceToken}`}>Review terms and pay</a>
        </> : <>
          <p>Accepted. You can sign the agreement and then review your deposit invoice.</p>
          {state.contractToken ? <a className="underline" href={`/sign/${state.contractToken}`}>Read and sign the agreement</a> : <p>Contact Dylan for your agreement link.</p>}
          {state.invoiceToken ? <a className="underline" href={`/pay/${state.invoiceToken}`}>Pay the booking deposit</a> : null}
        </>}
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
