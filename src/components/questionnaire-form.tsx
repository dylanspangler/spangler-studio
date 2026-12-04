"use client";

import { useState } from "react";
import { questionnaireFields } from "@/lib/content";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function QuestionnaireForm({
  token,
  initial,
  submitted,
  fields = questionnaireFields,
}: {
  token: string;
  initial: Record<string, string>;
  submitted: boolean;
  fields?: { key: string; label: string; type: "text" | "textarea"; hint?: string }[];
}) {
  const [done, setDone] = useState(submitted);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const answers: Record<string, string> = {};
    for (const field of fields) {
      answers[field.key] = String(form.get(field.key) ?? "");
    }
    const response = await fetch("/api/questionnaires/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, answers }),
    });
    const data = (await response.json()) as { error?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Could not save.");
      return;
    }
    setDone(true);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {done ? <p className="border border-[#0c5270] bg-white px-4 py-3 text-sm">Saved. You can update it and send it again.</p> : null}
      <FieldGroup>
        {fields.map((field) => (
          <Field key={field.key}>
            <FieldLabel htmlFor={field.key}>{field.label}</FieldLabel>
            {field.type === "textarea" ? (
              <Textarea id={field.key} name={field.key} defaultValue={initial[field.key] ?? ""} rows={4} placeholder={field.hint} />
            ) : (
              <Input id={field.key} name={field.key} defaultValue={initial[field.key] ?? ""} />
            )}
          </Field>
        ))}
      </FieldGroup>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button type="submit" disabled={pending} className="bg-black px-4 py-3 text-sm text-white disabled:opacity-60">
        {pending ? "Saving…" : "Save questionnaire"}
      </button>
    </form>
  );
}
