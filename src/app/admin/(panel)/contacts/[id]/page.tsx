import { projectKey,projectFiles,milestones } from "@/lib/project-hub";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContactReach } from "@/components/admin/contact-reach";
import { stageTone } from "@/lib/stage-tone";
import { ContactTools } from "@/components/admin/contact-tools";
import { ReplyBox } from "@/components/admin/reply-box";
import { Badge } from "@/components/ui/badge";
import { all, contactName, get, parseFields, parseTags, type ContactRow, type DealRow } from "@/lib/db";
import { mergedEmailTemplates } from "@/lib/flows";
import { formatMoney } from "@/lib/money";
import { clientDetails, shortDate, shortDateTime } from "@/lib/dates";
import { appUrl } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ContactPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ project?: string }> }) {
  const { id } = await params;
  const contact = await get<ContactRow>("SELECT * FROM contacts WHERE id = ?", [id]);
  if (!contact) notFound();
  const deals = await all<DealRow & { stage_name: string; pipeline_name: string; pipeline_kind: string }>(
    `SELECT d.*, s.name AS stage_name, p.name AS pipeline_name, p.kind AS pipeline_kind
     FROM deals d JOIN stages s ON s.id = d.stage_id JOIN pipelines p ON p.id = d.pipeline_id
     WHERE d.contact_id = ? ORDER BY d.updated_at DESC`,
    [id],
  );
  const selected = (await searchParams).project;
  const deal = deals.find(item => item.id === selected) ?? deals[0];
  const progress = new Map(await Promise.all(deals.map(async d=>{
    const key=await projectKey(d.id);
    const preference=await get<{name:string}>("SELECT c.name FROM project_access p JOIN catalog_items c ON c.id=p.preferred_package WHERE p.deal_id=?",[d.id]);
    return [d.id,{key,steps:milestones(await projectFiles(d.id)),preference:preference?.name}] as const;
  })));
  const notes = await all<{ id: string; body: string; created_at: string }>(
    "SELECT * FROM notes WHERE contact_id = ? ORDER BY created_at DESC",
    [id],
  );
  const activity = await all<{ id: string; type: string; body: string; created_at: string }>(
    "SELECT * FROM activities WHERE contact_id = ? ORDER BY created_at DESC LIMIT 30",
    [id],
  );
  const questionnaire = await get<{ token: string; submitted_at: string | null }>(
    "SELECT token, submitted_at FROM questionnaires WHERE contact_id = ? AND deal_id = ? ORDER BY created_at DESC LIMIT 1",
    [id, deal?.id ?? null],
  );
  const deliveries = await all<{ slug: string; couple_names: string; deal_id:string|null; published:number }>(
    "SELECT slug, couple_names, deal_id, published FROM deliveries WHERE contact_id = ?",
    [id],
  );
  const contracts = await all<{ id: string; token: string; status: string; title: string; signed_at: string | null }>(
    "SELECT id, token, status, title, signed_at FROM contracts WHERE contact_id = ? ORDER BY created_at DESC",
    [id],
  );
  const invoices = await all<{ id: string; title: string; amount_cents: number; status: string; token: string; due_at: string | null }>(
    "SELECT id, title, amount_cents, status, token, due_at FROM invoices WHERE contact_id = ? ORDER BY created_at DESC",
    [id],
  );
  const dealKind = deal?.pipeline_kind === "realestate" ? "realestate" : deal?.pipeline_kind === "business" ? "business" : "wedding";
  const catalogKinds = dealKind === "realestate" ? ["real_estate"] : dealKind === "business" ? ["business"] : ["wedding_package", "addon"];
  const catalog = (await all<{name:string; cents:number; details:string}>(`SELECT name, price_cents AS cents, details FROM catalog_items WHERE active=1 AND kind IN (${catalogKinds.map(() => "?").join(",")}) ORDER BY kind,price_cents`, catalogKinds))
    .map(item => ({ ...item, details: clientDetails(item.details) }));
  const templates = await mergedEmailTemplates(contact.id, deal ?? null);
  const questionnaireStatus = questionnaire
    ? questionnaire.submitted_at
      ? "submitted"
      : "not submitted yet"
    : "not created";
  const fields = parseFields(contact.custom_fields);
  const relevant = deliveries.filter(d=>d.deal_id===deal?.id || (!d.deal_id && deals.length<=1));
  const deliveryState = relevant.some(d=>d.published) || deal?.stage_name==="Delivered" ? "Delivered"
    : relevant.length || ["In Production","Shot","Editing"].includes(deal?.stage_name||"") ? "In progress" : "Not delivered";
  const tool=(part:"contact"|"note"|"value"|"delivery")=>(
      <ContactTools preview={process.env.STUDIO_STATIC_PREVIEW === "1"} part={part} status={deliveryState} dealKind={dealKind}
        contactId={contact.id}
        dealId={deal?.id ?? null}
        tags={parseTags(contact.tags)}
        fields={fields}
        firstName={contact.first_name}
        lastName={contact.last_name}
        email={contact.email}
        phone={contact.phone}
        company={contact.company}
        dealValue={deal ? String(deal.value_cents / 100) : ""}
        packageName={deal?.package_name ?? ""}
        coupleTitle={deal?.title ?? `${contact.first_name} ${contact.last_name}`.trim()}
        eventDate={deal?.event_date ?? ""}
        venue={deal?.venue ?? ""}
      />
  );
  return (
    <div className="contact-workspace">
      <div className="contact-summary">
        <div>
          <h1 className="font-heading text-3xl">{contactName(contact)}</h1>
          {deal ? <p className={`mt-1 text-sm font-medium ${stageTone(deal.stage_name)}`}>{deal.stage_name}</p> : null}
          <ContactReach contactId={contact.id} email={contact.email} phone={contact.phone} />
          <div className="mt-2 flex flex-wrap gap-1">
            {parseTags(contact.tags).map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
          </div>
        </div>
        {deals.map((item) => (
          <article key={item.id} className="rounded-xl border bg-card p-4">
            <p className="text-xs tracking-wide uppercase text-muted-foreground">{item.pipeline_name}</p>
            <h2 className="text-lg font-medium">{item.title}</h2>
            {deals.length > 1 && (item.id === deal?.id ? <span className="text-sm font-medium">Selected project</span> :
              <Link className="text-sm underline" href={`/admin/contacts/${id}?project=${item.id}`}>Select project</Link>)}
            <p className="text-sm"><span className={`font-medium ${stageTone(item.stage_name)}`}>{item.stage_name}</span> · {formatMoney(item.value_cents)} · {item.package_name || "No package"}</p>
            <p className="text-sm text-muted-foreground">{[shortDate(item.event_date), item.venue].filter(Boolean).join(" · ")}</p>
            <div className="my-3 flex flex-wrap gap-2">{progress.get(item.id)?.steps.map(s=><span className="rounded-md bg-muted p-2 text-xs" key={s.name}>{s.name} · {shortDate(s.date)||"Pending"}</span>)}</div>
            {progress.get(item.id)?.preference && <p>Package requested: {progress.get(item.id)?.preference}</p>}
            <a className="underline" href={"/project/"+progress.get(item.id)?.key}>Client project portal</a>
            <p className="mt-2 text-sm"><Link className="underline" href={`/book?lead=${item.booking_token}`}>Booking link</Link></p>
          </article>
        ))}
        {questionnaire ? (
          <p className="text-sm">
            Questionnaire {questionnaireStatus}:{" "}
            <Link className="underline" href={`/q/${questionnaire.token}`}>{appUrl()}/q/{questionnaire.token}</Link>
          </p>
        ) : null}
        <section className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium">Contracts</h2>
            <Link href="/admin/contracts" className="text-sm underline">All contracts</Link>
          </div>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {contracts.length === 0 ? <li className="text-muted-foreground">None yet.</li> : null}
            {contracts.map((contract) => (
              <li key={contract.id}>
                {contract.title} · <span className="capitalize">{contract.status}</span>
                {contract.signed_at ? ` · signed ${shortDate(contract.signed_at)}` : ""}
                {" · "}
                <Link className="underline" href={`/sign/${contract.token}`}>client link</Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium">Invoices</h2>
            <Link href="/admin/invoices" className="text-sm underline">All invoices</Link>
          </div>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {invoices.length === 0 ? <li className="text-muted-foreground">None yet.</li> : null}
            {invoices.map((invoice) => (
              <li key={invoice.id}>
                {invoice.title} · {formatMoney(invoice.amount_cents)} · {invoice.status}
                {" · "}
                <Link className="underline" href={`/pay/${invoice.token}`}>pay link</Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="contact-editor">{tool("contact")}</div>
        <section className="contact-email rounded-xl border bg-card p-4">
          <h2 className="mb-2 font-medium">Email</h2>
          <ReplyBox key={deal?.id ?? contact.id} contactId={contact.id} templates={templates} deal={deal ? {id:deal.id, kind:dealKind, venue:deal.venue, eventDate:deal.event_date, packageName:deal.package_name, valueCents:deal.value_cents, depositCents:deal.deposit_cents} : null} packages={catalog} />
        </section>
      <div className="contact-history">
        {tool("note")}
        <section>
          <h2 className="mb-2 font-medium">Notes</h2>
          <div className="flex flex-col gap-2">
            {notes.length === 0 ? <p className="text-sm text-muted-foreground">No notes yet.</p> : null}
            {notes.map((note) => (
              <article key={note.id} className="rounded-lg border bg-card p-3 text-sm">
                <p>{note.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">{shortDateTime(note.created_at)}</p>
              </article>
            ))}
          </div>
        </section>
        <section>
          <h2 className="mb-2 font-medium">Activity</h2>
          <ol className="flex flex-col gap-2">
            {activity.map((item) => (
              <li key={item.id} className="text-sm">
                <span className="text-muted-foreground">{item.type} · {shortDateTime(item.created_at)}</span>
                <div>{item.body}</div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="contact-value">{tool("value")}</div>
      <div className="contact-delivery">{tool("delivery")}
        {deliveries.filter(d=>d.published).map((page) => (
          <p key={page.slug} className="text-sm">
            Delivery {page.couple_names}: <Link className="underline" href={`/d/${page.slug}`}>/d/{page.slug}</Link>
          </p>
        ))}
      </div>
    </div>
  );
}
