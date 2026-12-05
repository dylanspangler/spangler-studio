"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { howFoundOptions } from "@/lib/content";
import { BookedDate, DateStatusLine, useDateCheck, type Referral } from "@/components/wedding/date-check";

export function InquiryForm({ preview }: { preview: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [howFound, setHowFound] = useState("");
  const { dateCheck, setDateCheck, checkDate, booked } = useDateCheck();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(event.currentTarget);
    const payload = {
      kind: "wedding",
      fullName: String(form.get("fullName") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      weddingDate: String(form.get("weddingDate") ?? ""),
      venue: String(form.get("venue") ?? ""),
      budget: String(form.get("budget") ?? ""),
      details: String(form.get("details") ?? ""),
      howFound,
    };
    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string; bookingToken?: string; booked?: boolean; referrals?: Referral[] };
      if (data.booked) {
        setDateCheck({ date: payload.weddingDate, status: "booked", referrals: data.referrals });
        return;
      }
      if (!response.ok) throw new Error(data.error || "Could not send that.");
      const thankYou = data.bookingToken ? `/inquire/thanks?lead=${encodeURIComponent(data.bookingToken)}` : "/inquire/thanks/";
      if (preview) window.location.assign(thankYou);
      else router.push(thankYou);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not send that.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5 bg-white p-6 sm:p-8">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="fullName">Full name</FieldLabel>
          <Input id="fullName" name="fullName" required autoComplete="name" placeholder="Full name" />
        </Field>
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input id="email" name="email" type="email" required autoComplete="email" placeholder="Email" />
        </Field>
        <Field>
          <FieldLabel htmlFor="phone">Phone</FieldLabel>
          <Input id="phone" name="phone" type="tel" required autoComplete="tel" placeholder="Phone" />
        </Field>
        <Field>
          <FieldLabel htmlFor="weddingDate">Wedding date</FieldLabel>
          <Input id="weddingDate" name="weddingDate" type="date" required aria-describedby="date-status" onChange={(event) => checkDate(event.target.value)} />
          <DateStatusLine check={dateCheck} />
          {booked && dateCheck ? <BookedDate check={dateCheck} /> : null}
        </Field>
        <Field>
          <FieldLabel htmlFor="venue">Wedding location / venue</FieldLabel>
          <Input id="venue" name="venue" required placeholder="Location" />
        </Field>
        <Field>
          <FieldLabel htmlFor="budget">What is your budget?</FieldLabel>
          <Input id="budget" name="budget" placeholder="Signature, or about $4,350" />
        </Field>
        <Field>
          <FieldLabel htmlFor="details">Details</FieldLabel>
          <Textarea id="details" name="details" rows={5} placeholder="Fill me in on what you're looking for" />
        </Field>
        <Field>
          <FieldLabel>How did you find us?</FieldLabel>
          <Select value={howFound} onValueChange={setHowFound}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose one" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {howFoundOptions.map((option) => (
                  <SelectItem key={option} value={option}>{option}</SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button type="submit" disabled={pending || booked} className="bg-[#0c5270] px-4 py-3 text-sm text-white disabled:opacity-60">
        {pending ? "Sending…" : booked ? "That date is booked" : "Submit"}
      </button>
    </form>
  );
}
