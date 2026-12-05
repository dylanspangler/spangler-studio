"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Check, Clapperboard } from "lucide-react";
import { FilmGallery } from "@/components/film-gallery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { filmUrl, mediaLinkFields, type DeliveryKind } from "@/lib/delivery";

export type DeliveryContact = {
  id: string;
  name: string;
  dealId: string | null;
  title: string;
  eventDate: string;
  venue: string;
  kind?: DeliveryKind;
};

const filmFields = [
  ["highlight1080", "Highlight 1080p"], ["highlight4k", "Highlight 4K"],
  ["ceremony", "Ceremony"], ["reception", "Reception"],
] as const;
const emptyFilms = {highlight1080:"", highlight4k:"", ceremony:"", reception:""};


function slugify(value: string) {
  return value.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function DeliveryBuilder({ contacts, preview = false, lockedContactId, deliveryStatus }: {
  contacts: DeliveryContact[];
  preview?: boolean;
  lockedContactId?: string;
  deliveryStatus?: "Delivered" | "In progress" | "Not delivered";
}) {
  const locked = contacts.find(item => item.id === lockedContactId);
  const initialTitle = locked?.title || locked?.name || "";
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [contactId, setContactId] = useState(locked?.id ?? "");
  const [coupleNames, setCoupleNames] = useState(initialTitle);
  const [slug, setSlug] = useState(slugify(initialTitle));
  const [weddingDate, setWeddingDate] = useState(locked?.eventDate ?? "");
  const [venue, setVenue] = useState(locked?.venue ?? "");
  const [folder, setFolder] = useState("");
  const [films, setFilms] = useState(emptyFilms);
  const [media, setMedia] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [published, setPublished] = useState("");
  const [complete, setComplete] = useState(false);
  const [pending, setPending] = useState<"fill" | "publish" | "">("");
  const selected = contacts.find(item => item.id === contactId);
  const kind: DeliveryKind = selected?.kind ?? "wedding";
  const wedding = kind === "wedding";
  const mediaFields = mediaLinkFields(kind);
  const filmCount = wedding ? Object.values(films).filter(value => filmUrl(value)).length : mediaFields.filter(item => filmUrl(media[item.key] ?? "")).length;
  const steps = ["Client", wedding ? "Films" : "Files", "Review & publish"];
  const linksJson = JSON.stringify(mediaFields.map(item => ({ key: item.key, label: item.label, url: (media[item.key] ?? "").trim() })).filter(item => item.url));
  const status = published || deliveryStatus === "Delivered" ? "Delivered" : filmCount || folder || deliveryStatus === "In progress" ? "In progress" : "Not delivered";
  const field = "grid gap-1 text-sm font-medium";

  function applyContact(id: string) {
    setContactId(id);
    const next = contacts.find(item => item.id === id);
    setCoupleNames(next?.title || next?.name || "");
    setSlug(slugify(next?.title || next?.name || ""));
    setWeddingDate(next?.eventDate ?? "");
    setVenue(next?.venue ?? "");
    setFolder("");
    setFilms(emptyFilms);
    setMedia({});
    setNote("");
  }

  async function fillTiles() {
    setPending("fill");
    setError("");
    setNote("");
    try {
      const response = await fetch("/api/admin/action", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"match-drive",folder}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Drive could not be read.");
      setFilms(current => ({
        highlight1080: current.highlight1080 || data.highlight1080 || "",
        highlight4k: current.highlight4k || data.highlight4k || "",
        ceremony: current.ceremony || data.ceremony || "",
        reception: current.reception || data.reception || "",
      }));
      setNote(data.note || "Drive folder checked.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Drive could not be read.");
    } finally {
      setPending("");
    }
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNote(`${label} copied.`);
    } catch {
      setNote("Select the text and copy it manually.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (step === 0) {
      if (!selected || !coupleNames.trim() || !slugify(slug)) return setError("Choose a client and enter a gallery title and link name.");
      setStep(1);
      return;
    }
    if (step === 1) {
      const entered = wedding ? Object.values(films) : Object.values(media);
      if (!filmCount || entered.some(value => value.trim() && !filmUrl(value))) return setError(wedding ? "Add at least one valid film link." : "Add at least one valid Google Drive link.");
      setStep(2);
      return;
    }
    if (pending || !selected) return;
    setNote("");
    if (preview) {
      setComplete(true);
      return;
    }
    setPending("publish");
    try {
      const response = await fetch("/api/admin/action", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          action:"create-delivery",contactId:selected.id,dealId:selected.dealId,
          coupleNames,weddingDate,venue,slug,...(wedding ? films : {}),kind,
          links: wedding ? [] : mediaFields.map(item => ({ key: item.key, url: media[item.key] ?? "" })),markDelivered:true,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.slug) throw new Error(data.error || "Could not publish.");
      setPublished(new URL(`/d/${data.slug}`,window.location.origin).href);
      setComplete(true);
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not publish.");
    } finally {
      setPending("");
    }
  }

  const hello = `Hi ${selected?.name.split(/\s+/)[0] || "there"},`;
  const draftMessage = wedding
    ? `${hello}\n\nYour wedding films are ready! You can watch and download them here:\n${published}\n\nThank you for letting me capture your day. I hope you enjoy reliving it!\n\nDylan\nDS Wedding Films`
    : kind === "realestate"
      ? `${hello}\n\nThe media for ${venue || "the listing"} is ready. Everything is on one page, including the unbranded video for the MLS:\n${published}\n\nThanks for the shoot. Let me know when the next listing is coming up.\n\nDylan\nSpangler Media`
      : `${hello}\n\nYour project files are ready. You can watch and download everything here:\n${published}\n\nThank you for working with Spangler Media.\n\nDylan\nSpangler Media`;

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <header className="flex items-center gap-2 rounded-lg bg-sky-50 p-3 text-[#164565]">
        <Clapperboard size={18} aria-hidden />
        <h2 className="font-semibold">{wedding ? "Create a film gallery" : "Create a delivery page"}</h2>
        {deliveryStatus && <span className="delivery-status ml-auto" data-state={status}>{status}</span>}
      </header>
      {complete ? (
        <div className="space-y-4">
          <p role="status" className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 font-semibold text-emerald-900"><Check size={18} aria-hidden />{preview ? "Sample page reviewed" : "Delivery page published and ready to share"}</p>
          {preview ? <p className="text-sm text-muted-foreground">This preview uses sample data. Publishing and sharing are available on the connected CRM.</p> : <>
            <label className={field}>Page link<Input readOnly value={published} onFocus={event=>event.currentTarget.select()} /></label>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={()=>void copy(published,"Page link")}>Copy link</Button>
              <Button asChild variant="outline"><a href={published}>Open page</a></Button>
            </div>
            <label className={field}>Delivery message<textarea readOnly rows={7} value={draftMessage} className="rounded-md border p-3 text-sm font-normal" /></label>
            <Button type="button" variant="outline" onClick={()=>void copy(draftMessage,"Delivery message")}>Copy delivery message</Button>
          </>}
          {note && <p role="status" className="text-sm">{note}</p>}
          <button type="button" className="block text-sm underline" onClick={()=>{applyContact(locked?.id ?? "");setStep(0);setComplete(false);setPublished("");}}>Create another page</button>
        </div>
      ) : <>
        <ol aria-label="Delivery steps" className="flex flex-wrap gap-1.5 text-xs font-semibold">
          {steps.map((label,index)=><li key={label} aria-current={step===index?"step":undefined} className={`rounded-md px-2.5 py-1.5 ${step===index?"bg-primary text-primary-foreground":"bg-slate-100 text-slate-600"}`}>{label}</li>)}
        </ol>
        <form data-preview-local="true" onSubmit={submit} className="space-y-4">
          {step===0 && <div className="grid gap-3 sm:grid-cols-2">
            {!locked && <label className={`${field} sm:col-span-2`}>Client
              <select required className="h-10 rounded-md border bg-background px-3" value={contactId} onChange={event=>applyContact(event.target.value)}>
                <option value="">Choose a client</option>
                {contacts.map(item=><option key={item.id} value={item.id}>{item.name}{item.title ? ` — ${item.title}` : ""}</option>)}
              </select>
            </label>}
            <label className={field}>Gallery title<Input required value={coupleNames} onChange={event=>setCoupleNames(event.target.value)} /></label>
            <label className={field}>Link name<Input required value={slug} onChange={event=>setSlug(event.target.value)} /></label>
            <label className={field}>{wedding ? "Wedding date" : "Shoot date"}<Input type="date" value={weddingDate} onChange={event=>setWeddingDate(event.target.value)} /></label>
            <label className={field}>{wedding ? "Venue" : kind === "realestate" ? "Property address" : "Location"}<Input value={venue} onChange={event=>setVenue(event.target.value)} /></label>
          </div>}
          {step===1 && !wedding && <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Paste a Google Drive share link for each item you are delivering. Leave the rest empty. Set each link to “Anyone with the link can view”.</p>
            <div className="grid gap-3 rounded-lg border border-sky-100 bg-sky-50/50 p-3 sm:grid-cols-2">
              {mediaFields.map(item=><label key={item.key} className={field}>{item.label}<Input type="url" value={media[item.key] ?? ""} onChange={event=>setMedia(current=>({...current,[item.key]:event.target.value}))} placeholder="Paste a Google Drive link" /></label>)}
            </div>
          </div>}
          {step===1 && wedding && <div className="space-y-3">
            <label className={field}>Google Drive folder<Input value={folder} onChange={event=>setFolder(event.target.value)} placeholder="Paste a Drive folder link" /></label>
            <Button type="button" variant="secondary" disabled={Boolean(pending) || !folder.trim() || preview} onClick={()=>void fillTiles()}>{pending==="fill"?"Reading folder…":"Find films in Drive"}</Button>
            {preview && <p className="text-sm text-muted-foreground">Try the preview by pasting a film link below. Folder matching uses the connected CRM.</p>}
            {note && <p role="status" className="text-sm text-muted-foreground">{note}</p>}
            <div className="grid gap-3 rounded-lg border border-sky-100 bg-sky-50/50 p-3 sm:grid-cols-2">
              {filmFields.map(([key,label])=><label key={key} className={field}>{label}<Input type="url" value={films[key]} onChange={event=>setFilms(current=>({...current,[key]:event.target.value}))} placeholder="Paste a film link" /></label>)}
            </div>
          </div>}
          {step===2 && <div className="space-y-3">
            <p className="text-sm font-medium">Client preview · {filmCount} {wedding ? (filmCount===1?"film":"films") : (filmCount===1?"item":"items")}</p>
            <div className="client-preview"><FilmGallery preview row={{couple_names:coupleNames,wedding_date:weddingDate,venue,highlight_1080:films.highlight1080,highlight_4k:films.highlight4k,ceremony:films.ceremony,reception:films.reception,kind,links_json:linksJson}} /></div>
            <p className="text-sm text-muted-foreground">Open each link above to check it works for the client.</p>
          </div>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-2">
            {step>0 && <Button type="button" variant="outline" disabled={Boolean(pending)} onClick={()=>{setStep(step-1);setError("");}}>Back</Button>}
            <Button type="submit" disabled={Boolean(pending)}>{step===0?(wedding?"Continue to films":"Continue to files"):step===1?"Preview page":pending==="publish"?"Publishing…":preview?"Finish sample delivery":"Publish page"}</Button>
          </div>
        </form>
      </>}
    </section>
  );
}
