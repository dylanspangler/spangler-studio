import Link from "next/link";
import { FilmStill } from "@/components/wedding/film-still";
import { PhotoPlaceholder } from "@/components/photo-placeholder";
import { films, hero, testimonials } from "@/lib/content";

export default function HomePage() {
  const recent = films.slice(0, 3);
  return (
    <>
      <section className="relative min-h-[88vh] bg-black text-white">
        <PhotoPlaceholder label="Hero photograph placeholder" className="absolute inset-0 min-h-full" />
        <div className="relative mx-auto flex min-h-[88vh] max-w-4xl flex-col justify-end px-4 py-20">
          <p className="mb-4 text-[11px] tracking-[0.28em] uppercase text-white/70">Clinton, New Jersey</p>
          <h1 className="font-serif text-4xl leading-tight sm:text-6xl">{hero.title}</h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">{hero.body}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/inquire" className="bg-[#0c5270] px-5 py-3 text-xs tracking-[0.18em] uppercase">
              Book now
            </Link>
            <Link href="/films" className="border border-white/40 px-5 py-3 text-xs tracking-[0.18em] uppercase">
              Watch films
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="font-serif text-3xl sm:text-4xl">Recent wedding films</h2>
          <Link href="/films" className="text-sm tracking-[0.16em] uppercase text-[#0c5270]">View more</Link>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {recent.map((film) => (
            <a key={film.id} href={`https://www.youtube.com/watch?v=${film.id}`} className="group block">
              <span className="relative block aspect-video overflow-hidden bg-black">
                <FilmStill videoId={film.id} title={film.couple} className="absolute inset-0 block" />
              </span>
              <span className="mt-3 block font-serif text-xl">{film.couple}</span>
              <span className="text-sm text-neutral-600">{film.title}</span>
            </a>
          ))}
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 md:grid-cols-3">
          {testimonials.map((item) => (
            <figure key={item.name} className="flex flex-col gap-4">
              <blockquote className="font-serif text-lg leading-relaxed">“{item.quote}”</blockquote>
              <figcaption className="text-xs tracking-[0.2em] uppercase text-[#0c5270]">{item.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </>
  );
}
