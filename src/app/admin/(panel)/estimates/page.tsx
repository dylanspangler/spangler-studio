import { EstimateBuilder } from "@/components/admin/estimate-builder";
import { all } from "@/lib/db";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function EstimatesPage({ searchParams }: { searchParams: Promise<{ deal?: string }> }) {
  const { deal } = await searchParams;
  const estimates = await all<{
    id: string;
    title: string;
    status: string;
    total_cents: number;
    token: string;
    contact_id: string;
    name: string;
    sent_at: string | null;
  }>(
    `SELECT e.id, e.title, e.status, e.total_cents, e.token, e.contact_id, e.sent_at,
            c.first_name || ' ' || c.last_name AS name
     FROM estimates e JOIN contacts c ON c.id = e.contact_id
     ORDER BY COALESCE(e.sent_at,e.created_at) DESC, e.id DESC`,
  );
  const deals = await all<{ id: string; title: string; contact: string }>(
    `SELECT d.id, d.title, c.first_name || ' ' || c.last_name AS contact
     FROM deals d JOIN contacts c ON c.id = d.contact_id
     JOIN pipelines p ON p.id = d.pipeline_id
     WHERE p.kind = 'wedding'
     ORDER BY d.updated_at DESC`,
  );
  const catalog = await all<{ id: string; name: string; kind: string; price_cents: number }>(
    "SELECT id, name, kind, price_cents FROM catalog_items WHERE active = 1 ORDER BY kind, price_cents",
  );
  const sent = estimates.filter(item => item.status === "sent" || item.status === "viewed");
  const history = estimates.filter(item => !sent.includes(item));
  function list(items: typeof estimates) {
    return <ul className="estimate-list">{items.map(item => <li key={item.id}>
      <a href={`/estimate/${item.token}`} className="estimate-row">
        <div><strong>{item.name}</strong><span>{item.title}</span></div>
        <div><strong>{formatMoney(item.total_cents)}</strong><span>{item.status}{item.sent_at && " · "+new Date(item.sent_at).toLocaleDateString("en-US",{timeZone:"America/New_York",month:"short",day:"numeric",year:"numeric"})}</span></div>
        <span className="estimate-open">View client estimate</span>
      </a>
    </li>)}</ul>;
  }
  return <div className="space-y-5">
    <h1 className="font-heading text-3xl">Estimates</h1>
    {sent.length>0 && <section className="studio-panel"><h2>Sent estimates</h2>{list(sent)}</section>}
    <EstimateBuilder deals={deals} catalog={catalog} initialDealId={deal} />
    {history.length>0 && <section className="studio-panel"><h2>Estimate history</h2>{list(history)}</section>}
  </div>;
}
