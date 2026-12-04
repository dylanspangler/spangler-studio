"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ImportForm() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    const body = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/import", { method: "POST", body });
    const data = (await response.json()) as { error?: string; created?: number; updated?: number; rows?: number };
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Import failed.");
      return;
    }
    setMessage(`Read ${data.rows} rows. Created ${data.created}, updated ${data.updated}. Nothing was emailed.`);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <Input type="file" aria-label="Contacts CSV file" name="file" accept=".csv,text/csv" required />
      <Button type="submit" disabled={pending}>{pending ? "Importing…" : "Import contacts"}</Button>
      {message ? <p className="text-sm">{message}</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </form>
  );
}
