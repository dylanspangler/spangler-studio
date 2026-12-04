import type { Metadata } from "next";
import Link from "next/link";
import { PhotoPlaceholder } from "@/components/photo-placeholder";
import { mediaHero, mediaServices, meetDylan } from "@/lib/content";

export const metadata: Metadata = { title: { absolute: "Spangler Media" } };

export default function MediaHome() {
  return (
    <>
      <section className="relative min-h-[78vh] bg-black text-white">
        <PhotoPlaceholder label="Hero film still placeholder" className="absolute inset-0 min-h-full" />
        <div className="relative mx-auto flex min-h-[78vh] max-w-6xl flex-col justify-end px-4 py-16">
          <p className="font-display text-sm tracking-[0.35em] uppercase">{mediaHero.region}</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium leading-tight sm:text-6xl">{mediaHero.title}</h1>
          <p className="mt-4 max-w-xl text-lg text-white/80">{mediaHero.body}</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-16">
        <p className="font-display text-xs tracking-[0.24em] uppercase text-[#0c5270]">Services</p>
        <h2 className="mt-2 font-display text-3xl">Professional videography & drone services</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {mediaServices.map((service) => (
            <Link key={service.href} href={service.href} className="flex flex-col gap-4 border border-neutral-200 p-6 hover:border-black">
              <h3 className="font-display text-xl">{service.title}</h3>
              <p className="text-sm leading-relaxed text-neutral-700">{service.body}</p>
              <ul className="mt-auto flex flex-col gap-1 text-sm text-neutral-600">
                {service.uses.map((use) => <li key={use}>{use}</li>)}
              </ul>
              <span className="text-xs tracking-[0.16em] uppercase text-[#0c5270]">Learn more</span>
            </Link>
          ))}
        </div>
      </section>
      <section className="bg-neutral-950 text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-xs tracking-[0.22em] uppercase text-white/50">Our team</p>
            <h2 className="mt-3 font-display text-4xl">Meet Dylan Spangler</h2>
          </div>
          <p className="text-lg leading-relaxed text-white/85">{meetDylan}</p>
        </div>
      </section>
    </>
  );
}
