import Link from "next/link";
import { Kanban } from "@/components/admin/kanban";
import { all, get } from "@/lib/db";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

const kinds = [
  ["wedding", "Wedding Projects"],
  ["business", "Business Projects"],
  ["realestate", "Real Estate Projects"],
] as const;

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<{ pipeline?: string }> }) {
  const { pipeline: requested } = await searchParams;
  const kind = kinds.some(([value]) => value === requested) ? requested! : "wedding";
  const pipeline = await get<{ id: string; name: string }>("SELECT * FROM pipelines WHERE kind = ?", [kind]);
  if (!pipeline) return <p>Pipelines are not set up.</p>;
  const stages = await all<{ id: string; name: string; kind: string }>(
    "SELECT * FROM stages WHERE pipeline_id = ? ORDER BY CASE WHEN kind = 'lost' THEN 0 ELSE 1 END, position",
    [pipeline.id],
  );
  const deals = await all<{
    id: string;
    title: string;
    value_cents: number;
    event_date: string;
    venue: string;
    stage_id: string;
    contact_id: string;
    first_name: string;
    last_name: string;
  }>(
    `SELECT d.id, d.title, d.value_cents, d.event_date, d.venue, d.stage_id, d.contact_id, c.first_name, c.last_name
     FROM deals d JOIN contacts c ON c.id = d.contact_id WHERE d.pipeline_id = ?`,
    [pipeline.id],
  );
  const open = deals.filter((deal) => stages.find((stage) => stage.id === deal.stage_id)?.kind === "open");
  const openValue = open.reduce((sum, deal) => sum + deal.value_cents, 0);
  return (
    <div className="flex flex-col gap-5">
      <Kanban stages={stages} deals={deals} heading={<div>
        <h1 className="font-heading text-3xl">Opportunities</h1>
        <p className="text-sm text-muted-foreground">{pipeline.name} · {open.length} open · {formatMoney(openValue)}</p></div>}
        tabs={<div className="flex flex-wrap gap-2">
          {kinds.map(([value, label]) => (
            <Link
              key={value}
              href={`/admin/opportunities?pipeline=${value}`}
              className={`rounded-md border px-3 py-1.5 text-sm ${value === kind ? "bg-primary text-primary-foreground" : "bg-background"}`}
            >
              {label}
            </Link>
          ))}
        </div>} />
    </div>
  );
}
