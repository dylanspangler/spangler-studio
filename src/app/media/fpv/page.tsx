import type { Metadata } from "next";
import Link from "next/link";
import { PhotoPlaceholder } from "@/components/photo-placeholder";
import { fpvCopy, fpvIncludes, fpvPrices } from "@/lib/content";

export const metadata: Metadata = { title: { absolute: "FPV & drone · Spangler Media" } };

export default function FpvPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <p className="text-xs tracking-[0.22em] uppercase text-[#0c5270]">FPV fly-through</p>
      <h1 className="mt-3 max-w-3xl font-display text-4xl leading-tight sm:text-5xl">A new way to visualize the listing.</h1>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="flex flex-col gap-4 leading-relaxed">
          {fpvCopy.map((paragraph) => <p key={paragraph.slice(0, 32)}>{paragraph}</p>)}
        </div>
        <div>
          <PhotoPlaceholder label="FPV still placeholder" className="aspect-video" />
          <h2 className="mt-8 font-display text-2xl">What you&apos;ll get</h2>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            {fpvIncludes.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      </div>
      <h2 className="mt-14 font-display text-3xl">Pricing</h2>
      <p className="mt-2 text-sm text-neutral-600">Real estate listings</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {fpvPrices.map(([size, price]) => (
          <article key={size} className="border border-neutral-200 p-5">
            <h3 className="font-display text-lg">{size}</h3>
            <p className="mt-3 font-display text-3xl">{price}</p>
          </article>
        ))}
      </div>
      <p className="mt-8 text-neutral-700">Need photos or standard drone shots done while we&apos;re there?</p>
      <Link href="/media/pricing" className="mt-4 inline-block border border-black px-4 py-2 text-xs tracking-[0.16em] uppercase">
        See real estate packages
      </Link>
    </div>
  );
}
