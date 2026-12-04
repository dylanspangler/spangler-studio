import type { Metadata } from "next";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { faqs } from "@/lib/content";

export const metadata: Metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <p className="text-[11px] tracking-[0.24em] uppercase text-[#0c5270]">FAQ</p>
      <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">
        Here are some of the most common questions we get asked.
      </h1>
      <Accordion type="single" collapsible className="mt-10">
        {faqs.map((item, index) => (
          <AccordionItem key={item.q} value={`q-${index}`}>
            <AccordionTrigger className="font-serif text-left text-xl">{item.q}</AccordionTrigger>
            <AccordionContent className="text-base leading-relaxed text-neutral-700">{item.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
