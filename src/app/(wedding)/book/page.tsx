import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingForm } from "@/components/booking-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Book a consultation" };

export default function BookPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-[0.8fr_1.2fr]">
      <div>
        <p className="text-[11px] tracking-[0.24em] uppercase text-[#0c5270]">Consultation</p>
        <h1 className="mt-3 font-serif text-4xl leading-tight">Let’s find a time to talk.</h1>
        <p className="mt-4 leading-relaxed text-neutral-700">
          Share a few contact details, then choose an open time for a call with Dylan. Calls are scheduled at least 24 hours in advance.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm">Loading the calendar…</p>}>
        <BookingForm preview={process.env.STUDIO_STATIC_PREVIEW === "1"} />
      </Suspense>
    </div>
  );
}
