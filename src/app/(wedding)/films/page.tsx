import type { Metadata } from "next";
import { FilmStill } from "@/components/wedding/film-still";
import { films } from "@/lib/content";

export const metadata: Metadata = { title: "Films" };

export default function FilmsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <p className="text-[11px] tracking-[0.24em] uppercase text-[#0c5270]">Films</p>
      <h1 className="mt-3 max-w-3xl font-serif text-4xl leading-tight sm:text-5xl">
        It isn&apos;t just your film... it&apos;s your story.
      </h1>
      <p className="mt-4 font-serif text-2xl text-neutral-700">A core memory you&apos;ll cherish forever.</p>
      <div className="mt-12 grid gap-8 sm:grid-cols-2">
        {films.map((film) => (
          <a key={film.id} href={`https://www.youtube.com/watch?v=${film.id}`} className="group">
            <span className="relative block aspect-video overflow-hidden bg-black">
              <FilmStill videoId={film.id} title={film.couple} className="absolute inset-0 block" />
            </span>
            <span className="mt-3 block font-serif text-2xl">{film.couple}</span>
            <span className="text-sm text-neutral-600">{film.title}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
