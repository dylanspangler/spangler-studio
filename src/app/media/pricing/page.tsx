import type { Metadata } from "next";
import { reAddOns, reTiers } from "@/lib/content";
import { LeadForm } from "@/components/media/lead-form";

export const metadata: Metadata = { title: { absolute: "Pricing · Spangler Media" } };

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <p className="text-xs tracking-[0.22em] uppercase text-[#0c5270]">Our services</p>
      <h1 className="mt-3 font-display text-4xl">Pricing and packages</h1>
      <p className="mt-4 max-w-2xl leading-relaxed">
        We are thrilled that you are considering our production team to help you with your property listing. Leave it to our talented team to highlight your listings.
      </p>
      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        {reTiers.map((tier) => (
          <article key={tier.size} className="border border-neutral-200">
            <h2 className="border-b border-neutral-200 px-5 py-4 font-display text-xl">{tier.size}</h2>
            <ul>
              {tier.rows.map(([name, price]) => (
                <li key={name} className="flex items-baseline justify-between gap-3 px-5 py-3 text-sm">
                  <span>{name}</span>
                  <span className="font-display text-lg">{price}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <h2 className="mt-12 font-display text-2xl">Add-ons</h2>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {reAddOns.map((item) => <li key={item} className="border border-neutral-200 px-4 py-3 text-sm">{item}</li>)}
      </ul>
      <div className="mt-14 grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <h2 className="font-display text-3xl">Next steps</h2>
          <p className="mt-3 text-sm leading-relaxed tracking-wide uppercase">
            Fill out the form letting us know what packages you are interested in and any questions you have. We look forward to creating with you.
          </p>
        </div>
        <LeadForm kind="realestate" />
      </div>
    </div>
  );
}
