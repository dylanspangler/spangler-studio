import { Clapperboard, Film } from "lucide-react";
import { shortDate } from "@/lib/dates";
import Link from "next/link";
import { DeliveryBuilder, type DeliveryContact } from "@/components/admin/delivery-builder";
import { all, contactName, type ContactRow } from "@/lib/db";
import { deliveryKind } from "@/lib/delivery";

export const dynamic = "force-dynamic";

export default async function DeliveryAdminPage() {
  const rows = await all<ContactRow & { deal_id: string | null; title: string | null; event_date: string | null; venue: string | null; pipeline_kind: string | null }>(
    `SELECT c.*, d.id AS deal_id, d.title, d.event_date, d.venue, p.kind AS pipeline_kind
     FROM contacts c
     LEFT JOIN deals d ON d.id = (
       SELECT id FROM deals WHERE contact_id = c.id ORDER BY updated_at DESC LIMIT 1
     )
     LEFT JOIN pipelines p ON p.id = d.pipeline_id
     ORDER BY c.first_name, c.last_name`,
  );
  const contacts: DeliveryContact[] = rows.map((row) => ({
    id: row.id,
    name: contactName(row),
    dealId: row.deal_id,
    title: row.title || "",
    eventDate: row.event_date || "",
    venue: row.venue || "",
    kind: deliveryKind(row.pipeline_kind),
  }));
  const pages = await all<{ slug: string; couple_names: string; contact_id: string; wedding_date: string; venue: string; published: number }>(
    "SELECT slug, couple_names, contact_id, wedding_date, venue, published FROM deliveries ORDER BY created_at DESC",
  );
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-100 to-white px-5 py-6 sm:px-7">
        <div>
          <h1 className="font-heading text-3xl">Deliveries</h1>
          <p className="mt-1 text-sm text-muted-foreground">Publish a delivery page for any client, then share one link.</p>
        </div>
        <Clapperboard size={32} className="text-[#164565]" aria-hidden />
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <section className="overflow-hidden rounded-xl border bg-card">
          <h2 className="border-b bg-sky-50 px-4 py-3 font-semibold text-[#164565]">Delivery pages</h2>
          <ul className="divide-y">
            {pages.length === 0 && <li className="p-4 text-sm text-muted-foreground">Published delivery pages will appear here.</li>}
            {pages.map(page => (
              <li key={page.slug} className="flex gap-3 p-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-[#164565]"><Film size={19} aria-hidden /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link className="font-semibold hover:underline" href={`/admin/contacts/${page.contact_id}`}>{page.couple_names}</Link>
                    <span className="delivery-status" data-state={page.published ? "Delivered" : "In progress"}>{page.published ? "Published" : "Draft"}</span>
                  </div>
                  {(page.wedding_date || page.venue) && <p className="mt-1 text-sm text-muted-foreground">{[shortDate(page.wedding_date), page.venue].filter(Boolean).join(" · ")}</p>}
                  <div className="mt-2 flex flex-wrap gap-3 text-sm text-[#164565]">
                    {Number(page.published) === 1 && <a className="font-medium underline" href={`/d/${page.slug}`}>Open client page</a>}

                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <DeliveryBuilder contacts={contacts} preview={process.env.STUDIO_STATIC_PREVIEW === "1"} />
      </div>
    </div>
  );
}
