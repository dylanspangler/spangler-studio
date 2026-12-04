import type { Metadata } from "next";
import Link from "next/link";
import { reFaqs, reIntro } from "@/lib/content";

export const metadata: Metadata = { title: { absolute: "Real estate · Spangler Media" } };

const services = ["Photography", "Aerial photo & video", "FPV fly-through", "Virtual tours", "Floor plans"];

export default function RealEstatePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <p className="text-xs tracking-[0.22em] uppercase text-[#0c5270]">Real estate</p>
      <h1 className="mt-3 max-w-3xl font-display text-4xl leading-tight sm:text-5xl">
        An easy and professional process for listing media.
      </h1>
      <p className="mt-4 max-w-2xl text-neutral-700">
        We use specialized equipment and lighting to create vibrant, inviting images that make potential buyers feel like they&apos;re already at home.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        {services.map((service) => (
          <span key={service} className="border border-neutral-300 px-3 py-1 text-sm">{service}</span>
        ))}
      </div>
      <div className="mt-10 flex max-w-3xl flex-col gap-4 leading-relaxed">
        {reIntro.map((paragraph) => <p key={paragraph.slice(0, 40)}>{paragraph}</p>)}
      </div>
      <Link href="/media/pricing" className="mt-8 inline-block bg-black px-5 py-3 text-xs tracking-[0.16em] text-white uppercase">
        Pricing and packages
      </Link>
      <div className="mt-16 grid gap-6 md:grid-cols-3">
        {reFaqs.map((item) => (
          <article key={item.q} className="border border-neutral-200 p-5">
            <h2 className="font-display text-lg">{item.q}</h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-700">{item.a}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
