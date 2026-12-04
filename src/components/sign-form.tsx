"use client";

import { useState } from "react";
import { SuccessMoment } from "./success-moment";

export function SignForm({ token, signed, embedded = false }: { token: string; signed: boolean; embedded?: boolean }) {
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(signed);
  const [invoice, setInvoice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!agree) {
      setError("Confirm that you agree before signing.");
      return;
    }
    setPending(true);
    setError("");
    let response: Response, data: { error?: string; invoiceToken?: string | null };
    try {
      response = await fetch("/api/contracts/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, signerName: name, agreed: agree }),
      });
      data = (await response.json().catch(() => ({}))) as typeof data;
    } catch {
      setPending(false);
      setError("The connection dropped before your signature was saved. Check your internet and press Sign again.");
      return;
    }
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Could not sign.");
      return;
    }
    setDone(true);
    setInvoice(data.invoiceToken ?? null);
    setCelebrate(true);
  }

  if (done) {
    return (
      <div className={embedded ? "text-sm" : "border border-neutral-300 bg-white p-6"}>
        {celebrate ? (
          <SuccessMoment
            title="Agreement signed"
            message={`Thank you${name.trim() ? `, ${name.trim().split(/\s+/)[0]}` : ""}. Your signature is saved with the agreement.${invoice ? " The last step is your deposit." : ""}`}
            next={invoice ? { href: `/pay/${invoice}`, label: "Continue to your deposit", autoSeconds: 5 } : undefined}
            onClose={() => setCelebrate(false)}
            closeLabel={invoice ? "Stay on the agreement" : "Done"}
          />
        ) : null}
        <p className="script text-4xl leading-none">{name || "Signed"}</p>
        <p className="mt-2 text-xs text-neutral-700">Your name, the time, and the IP address are stored with the agreement.</p>
        {invoice ? (
          <a href={`/pay/${invoice}`} className="mt-3 inline-block bg-[#0c5270] px-3 py-2 text-sm text-white print:hidden">Pay the deposit</a>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className={embedded ? "flex w-full flex-col gap-2 print:hidden" : "flex flex-col gap-4 border border-neutral-300 bg-white p-6"}>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} className="mt-1" />
        I have read this agreement and I am signing as the client named in it, or on their behalf.
      </label>
      <label className="flex flex-col gap-2 text-sm">
        Type your full name
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          className="border border-neutral-300 px-3 py-2"
        />
      </label>
      <p className="script text-4xl text-[#0c5270]">{name || "Your signature"}</p>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button type="submit" disabled={pending} className="bg-black px-4 py-3 text-sm text-white disabled:opacity-60">
        {pending ? "Signing…" : "Sign agreement"}
      </button>
    </form>
  );
}
