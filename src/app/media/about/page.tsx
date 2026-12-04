import type { Metadata } from "next";
import { PhotoPlaceholder } from "@/components/photo-placeholder";
import { directorBio, directorPersonal } from "@/lib/content";

export const metadata: Metadata = { title: { absolute: "About · Spangler Media" } };

export default function AboutPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 lg:grid-cols-[0.9fr_1.1fr]">
      <div>
        <PhotoPlaceholder label="Portrait placeholder" className="aspect-[4/5] min-h-80" />
      </div>
      <div className="flex flex-col gap-8">
        <div>
          <p className="text-xs tracking-[0.22em] uppercase text-[#0c5270]">About us</p>
          <h1 className="mt-2 font-display text-4xl">Spangler Media</h1>
          <div className="mt-6 flex flex-col gap-4 leading-relaxed text-neutral-800">
            {directorBio.map((paragraph) => <p key={paragraph.slice(0, 24)}>{paragraph}</p>)}
          </div>
          <p className="mt-4 font-display text-xl">Let’s bring your vision to life.</p>
        </div>
        <div>
          <h2 className="font-display text-3xl">About the director</h2>
          <div className="mt-4 flex flex-col gap-4 leading-relaxed text-neutral-800">
            {directorPersonal.map((paragraph) => <p key={paragraph.slice(0, 24)}>{paragraph}</p>)}
          </div>
        </div>
      </div>
    </div>
  );
}
