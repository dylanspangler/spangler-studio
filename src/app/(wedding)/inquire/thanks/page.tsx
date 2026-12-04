import type { Metadata } from "next";
import Link from "next/link";
import { AnimatedCheck } from "@/components/success-moment";

export const metadata: Metadata = { title: "Inquiry received" };

export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  const { lead } = await searchParams;
  const book = lead ? `/book?lead=${encodeURIComponent(lead)}` : "/book";
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center" role="status">
      <AnimatedCheck />
      <p className="success-rise mt-6 text-[11px] tracking-[0.24em] uppercase text-[#0c5270]" style={{ animationDelay: "0.5s" }}>Received</p>
      <h1 className="success-rise mt-3 font-serif text-4xl" style={{ animationDelay: "0.55s" }}>I have your inquiry.</h1>
      <p className="success-rise mx-auto mt-4 max-w-xl leading-relaxed text-neutral-700" style={{ animationDelay: "0.65s" }}>
        Thanks for telling me about your wedding. If you’d like to talk through your plans, pick a time for a 30-minute consultation.
      </p>
      <p className="success-rise mx-auto mt-3 max-w-xl text-sm text-neutral-600" style={{ animationDelay: "0.7s" }}>
        You’ll hear back from me personally.
      </p>
      <Link href={book} className="success-rise mt-8 inline-block bg-[#0c5270] px-5 py-3 text-xs tracking-[0.16em] text-white uppercase">
        Book a consultation
      </Link>
    </div>
  );
}
