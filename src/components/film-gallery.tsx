import { filmUrl, parseDeliveryLinks, type DeliveryKind } from "@/lib/delivery";
import Link from "next/link";
import { Download, Film, FolderDown, Images, Smartphone, Star } from "lucide-react";

export type GalleryDetails = {
  couple_names: string;
  wedding_date: string;
  venue: string;
  highlight_1080: string;
  highlight_4k: string;
  ceremony: string;
  reception: string;
  kind?: DeliveryKind | string | null;
  links_json?: string | null;
};

const mediaIcons = { branded: Film, unbranded: Film, social: Smartphone, photos: Images, all: FolderDown } as const;

export function FilmGallery({ row, preview = false, reviewUrl = "" }: { row: GalleryDetails; preview?: boolean; reviewUrl?: string }) {
  if (row.kind === "realestate" || row.kind === "business") return <MediaGallery row={row} preview={preview} reviewUrl={reviewUrl} />;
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
        {reviewUrl && films.length ? (
          <div className="mt-10 rounded-2xl border border-sky-100/15 bg-[#102942] p-6 text-center">
            <p className="font-serif text-2xl">Loved your films?</p>
            <p className="mt-2 text-slate-300">A quick Google review helps other couples find DS Wedding Films. It only takes a minute.</p>
            <a href={reviewUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-full bg-sky-100 px-5 py-2.5 text-sm font-semibold text-[#0b2540] hover:bg-white"><Star size={16} aria-hidden /> Leave a Google review</a>
          </div>
        ) : null}
        {!preview && <Link href="/" className="mt-12 inline-block text-sm text-sky-200 underline underline-offset-4">DS Wedding Films</Link>}
      </section>
    </div>
  );
}

function MediaGallery({ row, preview, reviewUrl }: { row: GalleryDetails; preview: boolean; reviewUrl: string }) {
  const Title = preview ? "h3" : "h1";
  const links = parseDeliveryLinks(row.links_json);
  const realtor = row.kind === "realestate";
  const eventDate = /^\d{4}-\d{2}-\d{2}$/.test(row.wedding_date) ? new Date(`${row.wedding_date}T12:00:00Z`) : null;
  const dateLabel = eventDate && Number.isFinite(eventDate.getTime()) ? eventDate.toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" }) : "";
  const place = row.venue.trim() && row.venue.trim().toLowerCase() !== row.couple_names.trim().toLowerCase() ? row.venue : "";
  const subtitle = realtor ? [place, dateLabel && `Shot ${dateLabel}`] : [dateLabel, place];
  return (
    <div className={`bg-[#f6f8fa] text-neutral-900 ${preview ? "overflow-hidden rounded-xl border" : "min-h-screen"}`}>
      <header className="bg-[#0c5270] text-white">
        <div className={`mx-auto max-w-5xl px-5 ${preview ? "py-8" : "py-14 sm:px-10 sm:py-20"}`}>
          <p className="text-sm font-semibold tracking-wide text-sky-100">SPANGLER MEDIA</p>
          <Title className={`mt-4 break-words font-semibold leading-tight ${preview ? "text-2xl" : "text-3xl sm:text-5xl"}`}>{row.couple_names}</Title>
          {subtitle.some(Boolean) && <p className="mt-3 text-sky-50">{subtitle.filter(Boolean).join(" · ")}</p>}
        </div>
      </header>
      <section aria-labelledby="media-title" className={`mx-auto max-w-5xl px-5 ${preview ? "py-6" : "py-10 sm:px-10"}`}>
        <h2 id="media-title" className="text-2xl font-semibold">{realtor ? "Your listing media" : "Your project files"}</h2>
        {links.length ? <>
          <p className="mt-2 text-neutral-600">{realtor ? "Everything is ready to post. Use the unbranded video on the MLS." : "Everything is ready to use. Thank you for working with Spangler Media."}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {links.map(link => {
              const Icon = mediaIcons[link.key as keyof typeof mediaIcons] ?? Download;
              return (
                <li key={link.key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#0c5270]/10 text-[#0c5270]"><Icon size={20} aria-hidden /></span>
                    <h3 className="font-semibold">{link.label}</h3>
                  </div>
                  <a href={filmUrl(link.url)} target="_blank" rel="noreferrer" aria-label={`Open ${link.label}`} className="inline-flex items-center gap-2 rounded-full bg-[#0c5270] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a4560]">
                    {link.key === "all" ? <><Download size={16} aria-hidden /> Download</> : "Open"}
                  </a>
                </li>
              );
            })}
          </ul>
          <p className="mt-6 text-sm text-neutral-500">Files open in Google Drive, where you can watch or download them.</p>
        </> : <p className="mt-3 text-neutral-600">Your files will appear here once they have been added.</p>}
        {reviewUrl && links.length ? (
          <div className="mt-8 rounded-xl border bg-white p-6 text-center shadow-sm">
            <p className="text-lg font-semibold">Happy with the work?</p>
            <p className="mt-1 text-neutral-600">A quick Google review helps other {realtor ? "agents" : "businesses"} find Spangler Media.</p>
            <a href={reviewUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0c5270] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a4560]"><Star size={16} aria-hidden /> Leave a Google review</a>
          </div>
        ) : null}
      </section>
    </div>
  );
}
