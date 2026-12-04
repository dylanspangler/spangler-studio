import type { Metadata } from "next";
import Link from "next/link";
import { addOns, documentaryIncludes, filmLengths, packageNote, packages } from "@/lib/content";

export const metadata: Metadata = { title: "Packages" };

export default function PackagesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <p className="text-[11px] tracking-[0.24em] uppercase text-[#0c5270]">Investment</p>
      <h1 className="mt-3 max-w-3xl font-serif text-4xl leading-tight sm:text-5xl">
        We will build a custom package tailored to your vision for your wedding day.
      </h1>
      <p className="mt-6 font-serif text-3xl">Starting at $2,650</p>
      <p className="mt-2 text-neutral-600">Here are some popular packages couples have chosen in the past.</p>

      <div className="mt-12 grid gap-5 md:grid-cols-2">
        {packages.map((pkg) => (
          <article key={pkg.name} className="flex flex-col gap-4 border border-neutral-300 bg-white p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-serif text-2xl">{pkg.numeral}. {pkg.name} package</h2>
              <p className="font-serif text-2xl">{pkg.price}</p>
            </div>
            <ul className="flex flex-col gap-1 text-sm leading-relaxed">
              {pkg.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link href="/inquire" className="mt-auto w-fit bg-black px-4 py-2 text-[11px] tracking-[0.16em] text-white uppercase">
              Book now
            </Link>
          </article>
        ))}
      </div>

      <section className="mt-16 grid gap-10 border-t border-neutral-300 pt-12 md:grid-cols-2">
        <div>
          <h2 className="font-serif text-3xl">Films & add-ons</h2>
          <ul className="mt-6 flex flex-col gap-3">
            {filmLengths.map((film) => (
              <li key={film.name} className="flex items-baseline justify-between gap-4 border-b border-neutral-200 pb-2">
                <span className="font-serif text-lg">{film.name}</span>
                <span className="text-sm text-neutral-600">{film.length}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-neutral-600">Documentary film includes {documentaryIncludes.join(", ").toLowerCase()}.</p>
        </div>
        <div>
          <h2 className="font-serif text-3xl">Add-ons</h2>
          <ul className="mt-6 flex flex-col gap-3 text-sm leading-relaxed">
            {addOns.map((item) => (
              <li key={item} className="border-b border-neutral-200 pb-2">{item}</li>
            ))}
          </ul>
          <p className="mt-6 text-sm leading-relaxed text-neutral-700">{packageNote}</p>
        </div>
      </section>
    </div>
  );
}
