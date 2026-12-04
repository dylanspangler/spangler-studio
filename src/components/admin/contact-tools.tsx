"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel } from "@/components/ui/field";
import { DeliveryBuilder } from "@/components/admin/delivery-builder";

async function post(body: Record<string, unknown>) {
  const response = await fetch("/api/admin/action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json()) as { error?: string; slug?: string };
  if (!response.ok) throw new Error(data.error || "Could not save.");
  return data;
}

export function ContactTools({
  part,status,preview,
  contactId,
  dealId,
  tags,
  fields,
  firstName,
  lastName,
  email,
  phone,
  company,
  dealValue,
  packageName,
  coupleTitle,
  eventDate,
  venue,
  dealKind = "wedding",
}: {
  dealKind?: "wedding" | "business" | "realestate";
  preview?: boolean;
  part:"contact"|"note"|"value"|"delivery";
  status:"Delivered"|"In progress"|"Not delivered";
  contactId: string;
  dealId: string | null;
  tags: string[];
  fields: Record<string, string>;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  dealValue: string;
  packageName: string;
  coupleTitle: string;
  eventDate: string;
  venue: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [tagText, setTagText] = useState(tags.join(", "));
  const [fieldRows, setFieldRows] = useState(Object.entries(fields));
  const [message, setMessage] = useState("");

  async function run(body: Record<string, unknown>) {
    setError("");
    try {
      const data = await post(body);
      if (data.slug) setMessage(`Delivery page is live at /d/${data.slug}`);
      else setMessage("Saved.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      {part==="contact" && <form
        className="grid gap-3 rounded-xl border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const nextFields: Record<string, string> = {};
          fieldRows.forEach((_, index) => {
            const key = String(form.get(`key-${index}`) ?? "").trim();
            const value = String(form.get(`value-${index}`) ?? "").trim();
            if (key) nextFields[key] = value;
          });
          void run({
            action: "update-contact",
            id: contactId,
            firstName: form.get("firstName"),
            lastName: form.get("lastName"),
            email: form.get("email"),
            phone: form.get("phone"),
            company: form.get("company"),
            tags: tagText,
            fields: nextFields,
          });
        }}
      >
        <h2 className="font-medium">Contact</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field><FieldLabel>First name</FieldLabel><Input aria-label="First name" name="firstName" defaultValue={firstName} /></Field>
          <Field><FieldLabel>Last name</FieldLabel><Input aria-label="Last name" name="lastName" defaultValue={lastName} /></Field>
          <Field><FieldLabel>Email</FieldLabel><Input aria-label="Email" name="email" defaultValue={email} /></Field>
          <Field><FieldLabel>Phone</FieldLabel><Input aria-label="Phone" name="phone" defaultValue={phone} /></Field>
          <Field><FieldLabel>Company</FieldLabel><Input aria-label="Company" name="company" defaultValue={company} /></Field>
          <Field><FieldLabel>Tags</FieldLabel><Input aria-label="Tags, separated by commas" value={tagText} onChange={(event) => setTagText(event.target.value)} /></Field>
        </div>
        <div className="flex flex-col gap-2">
          {fieldRows.map(([key, value], index) => (
            <div key={`${key}-${index}`} className="grid gap-2 sm:grid-cols-2">
              <Input aria-label="Custom field name" name={`key-${index}`} defaultValue={key} />
              <Input aria-label="Custom field value" name={`value-${index}`} defaultValue={value} />
            </div>
          ))}
          <Button type="button" variant="outline" onClick={() => setFieldRows((rows) => [...rows, ["", ""]])}>Add custom field</Button>
        </div>
        <Button type="submit">Save contact</Button>
      </form>}

      {part==="note" && <form
        className="flex flex-col gap-2 rounded-xl border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void run({ action: "note", contactId, body: form.get("body") });
          event.currentTarget.reset();
        }}
      >
        <h2 className="font-medium">Note</h2>
        <Textarea name="body" rows={3} placeholder="What happened?" />
        <Button type="submit" variant="secondary">Add note</Button>
      </form>}

      {part==="value" && dealId ? (
        <form
          className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void run({
              action: "update-deal",
              dealId,
              value: form.get("value"),
              packageName: form.get("packageName"),
            });
          }}
        >
          <h2 className="font-medium sm:col-span-2">Deal value</h2>
          <Field><FieldLabel>Amount</FieldLabel><Input aria-label="Deal amount" name="value" defaultValue={dealValue} /></Field>
          <Field><FieldLabel>Package</FieldLabel><Input aria-label="Package" name="packageName" defaultValue={packageName} /></Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" variant="secondary">Update value</Button>
            {dealKind === "realestate" ? null : <Button type="button" variant="outline" onClick={() => void run({ action: "send-contract", dealId })}>Send agreement</Button>}
            <Button type="button" variant="outline" onClick={() => void run({ action: "mark-lost", dealId })}>Mark lost</Button>
            <Button type="button" variant="outline" onClick={() => void run({ action: "follow-up", dealId })}>Send next follow-up now</Button>
          </div>
        </form>
      ) : null}

      {part==="delivery" && <DeliveryBuilder deliveryStatus={status} preview={preview}
        lockedContactId={contactId}
        contacts={[{
          id: contactId,
          name: `${firstName} ${lastName}`.trim(),
          dealId,
          title: coupleTitle,
          eventDate,
          venue,
          kind: dealKind,
        }]}
      />}
    </div>
  );
}
