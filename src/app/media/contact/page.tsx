import type { Metadata } from "next";
import Link from "next/link";
import { LeadForm } from "@/components/media/lead-form";

export const metadata: Metadata = { title: { absolute: "Contact · Spangler Media" } };

export default function ContactPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-2">
      <div>
        <h1 className="font-display text-4xl">Contact us</h1>
        <p className="mt-4 leading-relaxed text-neutral-700">
          Tell me about your event or business film. For real estate, <Link className="underline" href="/request/listing">request a listing shoot</Link>.
        </p>
      </div>
      <LeadForm kind="business" />
    </div>
  );
}
