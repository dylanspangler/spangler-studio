import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Inquiry received" };

export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  const { lead } = await searchParams;
  const book = lead ? `/book?lead=${encodeURIComponent(lead)}` : "/book";
  return (
    <div className="mx-auto max-w-2xl px-4 py-24">
      <p className="text-[11px] tracking-[0.24em] uppercase text-[#0c5270]">Received</p>
      <h1 className="mt-3 font-serif text-4xl">I have your inquiry.</h1>
      <p className="mt-4 leading-relaxed text-neutral-700">
        Thanks for telling me about your wedding. If you’d like to talk through your plans, pick a time for a 30-minute consultation.
      </p>
      <Link href={book} className="mt-8 inline-block bg-[#0c5270] px-5 py-3 text-xs tracking-[0.16em] text-white uppercase">
        Book a consultation
      </Link>
    </div>
  );
}
