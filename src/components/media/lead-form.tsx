"use client";

import { useState } from "react";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { reServicesNeeded } from "@/lib/content";
import { AnimatedCheck } from "@/components/success-moment";

export function LeadForm({ kind }: { kind: "business" | "realestate" }) {
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [services, setServices] = useState<string[]>([]);

  function toggle(service: string) {
    setServices((current) => current.includes(service) ? current.filter((item) => item !== service) : [...current, service]);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          fullName: String(form.get("fullName") ?? ""),
          email: String(form.get("email") ?? ""),
          phone: String(form.get("phone") ?? ""),
          company: String(form.get("company") ?? ""),
          venue: String(form.get("venue") ?? ""),
          listingSize: String(form.get("listingSize") ?? ""),
          shootDate: String(form.get("shootDate") ?? ""),
          budget: String(form.get("budget") ?? ""),
          details: String(form.get("details") ?? ""),
          services: services.join(", "),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not send that.");
        return;
      }
      setDone(true);
    } catch {
      setError("Could not reach the studio. Your answers are still here. Please try again.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div className="border border-neutral-200 p-8 text-center" role="status">
        <AnimatedCheck size={72} />
        <h3 className="success-rise mt-5 text-2xl font-semibold" style={{ animationDelay: "0.5s" }}>Request received</h3>
        <p className="success-rise mx-auto mt-2 max-w-md text-neutral-700" style={{ animationDelay: "0.6s" }}>
          Thanks for reaching out. Dylan will reply with availability and next steps.
        </p>
      </div>
    );
  }

  return (
    <form data-preview-local="true" onSubmit={onSubmit} className="flex flex-col gap-4 border border-neutral-200 p-6">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="fullName">Name</FieldLabel>
          <Input id="fullName" name="fullName" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input id="email" name="email" type="email" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="phone">Phone</FieldLabel>
          <Input id="phone" name="phone" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="company">Company</FieldLabel>
          <Input id="company" name="company" />
        </Field>
        {kind === "realestate" ? (
          <>
            <Field>
              <FieldLabel htmlFor="venue">Listing address</FieldLabel>
              <Input id="venue" name="venue" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="listingSize">Size of listing</FieldLabel>
              <Input id="listingSize" name="listingSize" placeholder="Under 2000 sqft" />
            </Field>
            <Field>
              <FieldLabel>Services needed</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {reServicesNeeded.map((service) => (
                  <button
                    type="button"
                    key={service}
                    onClick={() => toggle(service)}
                    className={`border px-2 py-1 text-xs ${services.includes(service) ? "border-[#0c5270] bg-[#0c5270] text-white" : "border-neutral-300"}`}
                  >
                    {service}
                  </button>
                ))}
              </div>
            </Field>
          </>
        ) : (
          <Field>
            <FieldLabel htmlFor="venue">Event or project</FieldLabel>
            <Input id="venue" name="venue" placeholder="What are we filming?" />
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="shootDate">Date you hope to shoot</FieldLabel>
          <Input type="date" id="shootDate" name="shootDate" />
        </Field>
        <Field>
          <FieldLabel htmlFor="budget">Budget, if you have one</FieldLabel>
          <Input id="budget" name="budget" />
        </Field>
        <Field>
          <FieldLabel htmlFor="details">Additional information</FieldLabel>
          <Textarea id="details" name="details" rows={4} placeholder="Fill me in on what you're looking for" />
        </Field>
      </FieldGroup>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      <button type="submit" disabled={pending} className="bg-black px-4 py-3 text-sm text-white disabled:opacity-60">
        {pending ? "Sending…" : "Submit my information"}
      </button>
    </form>
  );
}
