"use client";

import { useRouter } from "next/navigation";
import { shortDate } from "@/lib/dates";
import { useState, useTransition } from "react";
import { formatMoney } from "@/lib/money";

export type BoardDeal = {
  id: string;
  title: string;
  value_cents: number;
  event_date: string;
  venue: string;
  stage_id: string;
  contact_id: string;
  first_name: string;
  last_name: string;
};

export type BoardStage = { id: string; name: string; kind: string };

export function Kanban({ stages, deals,heading,tabs }: {heading:React.ReactNode;tabs:React.ReactNode; stages: BoardStage[]; deals: BoardDeal[] }) {
  const router = useRouter();
  const [query,setQuery] = useState("");
  const matches = deals.filter(d=>[d.title,d.first_name,d.last_name,d.venue].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const [dragId, setDragId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function move(dealId: string, stageId: string) {
    setError("");
    startTransition(async () => {
      const response = await fetch("/api/admin/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "move-deal", dealId, stageId }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) setError(data.error || "Could not move the deal.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="board-top">{heading}<label className="board-search">Find a deal<input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Client, project, or venue" /></label></div>
      {tabs}
      {query && <p role="status" className="text-sm">{matches.length} matching {matches.length===1?"deal":"deals"}</p>}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="flex gap-3 overflow-x-auto pb-4">
        {stages.map((stage) => {
          const cards = matches.filter((deal) => deal.stage_id === stage.id);
          const total = cards.reduce((sum, deal) => sum + deal.value_cents, 0);
          const start=stages.findIndex(s=>/^(Estimate|Proposal|Quote) Sent$/i.test(s.name));
          const delivered=stage.name==="Delivered";
          const working=start>=0 && stages.indexOf(stage)>=start;
          const tone=stage.kind==="lost"?"Lost":delivered?"Delivered":working?"In progress":"Not ready";
          return (
            <section data-stage-tone={tone}
              key={stage.id}
              className="flex w-72 shrink-0 flex-col gap-2 rounded-xl bg-muted p-2"
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (dragId) move(dragId, stage.id);
                setDragId(null);
              }}
            >
              <header className="flex items-baseline justify-between gap-2 px-1">
                <h2 className="text-sm font-medium">{stage.name}</h2>
                <p className="text-xs text-muted-foreground">{cards.length} · {formatMoney(total)}</p>
              </header>
              <div className="flex min-h-24 flex-col gap-2">
                {cards.map((deal) => (
                  <article
                    key={deal.id}
                    draggable
                    onDragStart={() => setDragId(deal.id)}
                    className="pipeline-deal cursor-grab rounded-lg border bg-card p-3 shadow-sm active:cursor-grabbing"
                  >
                    <span className="pipeline-label">{tone}</span>
                    <a href={`/admin/contacts/${deal.contact_id}`} className="font-medium hover:underline">
                      {deal.title}
                    </a>
                    <p className="mt-1 text-sm">{formatMoney(deal.value_cents)}</p>
                    <p className="text-xs text-muted-foreground">{shortDate(deal.event_date) || "Date not set"}</p>
                    <p className="truncate text-xs text-muted-foreground">{deal.venue}</p>
                    <label className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
                      Move
                      <select
                        className="rounded-md border bg-background px-2 py-1 text-foreground"
                        value={stage.id}
                        disabled={pending}
                        onChange={(event) => move(deal.id, event.target.value)}
                      >
                        {stages.map((option) => (
                          <option key={option.id} value={option.id}>{option.name}</option>
                        ))}
                      </select>
                    </label>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
