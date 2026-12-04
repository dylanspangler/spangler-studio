import type { Metadata } from "next";
import Link from "next/link";
import { PhotoPlaceholder } from "@/components/photo-placeholder";

export const metadata: Metadata = { title: { absolute: "Digital marketing · Spangler Media" } };

const pieces = ["Brand film", "Paid social cut", "Website loop", "Product story"];

export default function DigitalPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <p className="text-xs tracking-[0.22em] uppercase text-[#0c5270]">Digital marketing</p>
      <h1 className="mt-3 max-w-3xl font-display text-4xl leading-tight sm:text-5xl">
        Create an advertisement to engage with potential clients.
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-neutral-700">
        Best used for paid advertising, websites, and social media. Aerials and ground footage, cut for the place the ad actually runs.
      </p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {pieces.map((piece) => (
          <PhotoPlaceholder key={piece} label={`Selected work placeholder · ${piece}`} className="aspect-video" />
        ))}
      </div>
      <Link href="/media/contact" className="mt-10 inline-block bg-black px-5 py-3 text-xs tracking-[0.16em] text-white uppercase">
        Get a quote
      </Link>
    </div>
  );
}
