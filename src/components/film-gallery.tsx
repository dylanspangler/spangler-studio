import { filmUrl } from "@/lib/delivery";
import Link from "next/link";
import { Download, Film } from "lucide-react";

export type GalleryDetails = {
  couple_names: string;
  wedding_date: string;
  venue: string;
  highlight_1080: string;
  highlight_4k: string;
  ceremony: string;
  reception: string;
};

export function FilmGallery({ row, preview = false }: { row: GalleryDetails; preview?: boolean }) {
  const Title = preview ? "h3" : "h1";
  const films = [
    { title: "Highlight film", format: "1080p", href: row.highlight_1080 },
    { title: "Highlight film", format: "4K", href: row.highlight_4k },
    { title: "Ceremony", format: "", href: row.ceremony },
    { title: "Reception", format: "", href: row.reception },
  ].map(film => ({ ...film, href: filmUrl(film.href) })).filter(film => film.href);
  const eventDate = new Date(`${row.wedding_date}T12:00:00Z`);
  const dateLabel = Number.isFinite(eventDate.getTime())
    ? eventDate.toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })
    : row.wedding_date;
  return (
    <div className={`bg-[#0a1828] text-white ${preview ? "overflow-hidden rounded-xl" : "min-h-screen"}`}>
      <header className="border-b border-white/10 bg-[radial-gradient(ellipse_at_top_right,#235378,#112942_60%,#0a1828)]">
        <div className={`mx-auto flex max-w-5xl flex-col justify-center px-5 ${preview ? "py-9" : "min-h-80 py-16 sm:min-h-96 sm:px-10"}`}>
          <p className="text-sm font-medium text-sky-200">DS Wedding Films</p>
          <Title className={`mt-5 break-words font-serif leading-tight text-white ${preview ? "text-3xl" : "text-4xl sm:text-7xl"}`}>{row.couple_names}</Title>
          {(dateLabel || row.venue) && <p className="mt-4 text-base text-slate-200">{[dateLabel, row.venue].filter(Boolean).join(" · ")}</p>}
        </div>
      </header>
      <section aria-labelledby="films-title" className="mx-auto max-w-5xl px-5 py-10 sm:px-10">
        <h2 id="films-title" className="font-serif text-3xl">Your wedding films</h2>
        {films.length ? <>
          <p className="mt-2 text-slate-300">Thank you for letting me capture your day. I hope you enjoy reliving it.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {films.map(film => (
              <li key={film.title + film.format} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-100/15 bg-[#102942] p-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-200/10 text-sky-200"><Film size={20} aria-hidden /></span>
                  <div><h3 className="font-semibold">{film.title}</h3>{film.format && <p className="text-sm text-slate-300">{film.format}</p>}</div>
                </div>
                <a href={film.href} aria-label={`Open ${film.title}${film.format ? " in " + film.format : ""}`} className="inline-flex items-center gap-2 rounded-full bg-sky-100 px-4 py-2 text-sm font-semibold text-[#0b2540] hover:bg-white"><Download size={16} aria-hidden /> Open film</a>
              </li>
            ))}
          </ul>
        </> : <p className="mt-3 text-slate-300">Your films will appear here once they’ve been added to the gallery.</p>}
        {!preview && <Link href="/" className="mt-12 inline-block text-sm text-sky-200 underline underline-offset-4">DS Wedding Films</Link>}
      </section>
    </div>
  );
}
