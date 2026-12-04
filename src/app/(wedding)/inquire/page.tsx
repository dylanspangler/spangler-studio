import type { Metadata } from "next";
import { InquiryForm } from "@/components/wedding/inquiry-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Contact" };

export default function InquirePage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-[1fr_1.1fr]">
      <div>
        <p className="text-[11px] tracking-[0.24em] uppercase text-[#0c5270]">Contact</p>
        <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">Tell me about the day.</h1>
        <p className="mt-4 max-w-md leading-relaxed text-neutral-700">
          Tell me where and when you’re getting married and what you’d love to capture. You can book a consultation after you send your inquiry.
        </p>
      </div>
      <InquiryForm preview={process.env.STUDIO_STATIC_PREVIEW === "1"} />
    </div>
  );
}
