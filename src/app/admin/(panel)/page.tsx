import { followUps } from "@/lib/follow-up-queue";
import { FollowUpList } from "@/components/admin/follow-up-list";
import Link from "next/link";
import { all } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { clientDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

function nyKey(iso: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", ...options }).format(new Date(iso));
}

const pipelineTabs = [
  { kind: "wedding", label: "Weddings", noun: "Wedding deals" },
  { kind: "business", label: "Business", noun: "Business deals" },
  { kind: "realestate", label: "Real estate", noun: "Real estate deals" },
] as const;
const closedStages = new Set(["Contract Signed", "Deposit Paid", "Booked", "In Production", "Shot", "Editing", "Delivered", "Paid"]);
const newStages = new Set(["New Inquiry", "Nurturing", "Qualified"]);

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ pipeline?: string }> }) {
  const requested = (await searchParams).pipeline;
  const tab = pipelineTabs.find(item => item.kind === requested) ?? pipelineTabs[0];
  const queue = await followUps();
  const now = new Date();
  const monthKey = nyKey(now.toISOString(), { year: "numeric", month: "2-digit" });
  const yearKey = nyKey(now.toISOString(), { year: "numeric" });

  // Booked work: signed agreements, plus realtor bookings, which are paid instead of signed.
  const signed = await all<{ signed_at: string; value_cents: number; title: string; contact_id: string }>(
    `SELECT c.signed_at, d.value_cents, d.title, d.contact_id
     FROM contracts c JOIN deals d ON d.id = c.deal_id
     WHERE c.status = 'signed' AND c.signed_at IS NOT NULL
     UNION ALL
     SELECT i.paid_at, i.amount_cents, i.title, i.contact_id
     FROM invoices i WHERE i.ack_required = 1 AND i.status = 'paid' AND i.paid_at IS NOT NULL`,
  );
  const paid = await all<{ paid_at: string; amount_cents: number; title: string; contact_id: string }>(
    "SELECT paid_at, amount_cents, title, contact_id FROM invoices WHERE status = 'paid' AND paid_at IS NOT NULL",
  );
  const inRange = (iso: string, scope: "month" | "year") =>
    scope === "month" ? nyKey(iso, { year: "numeric", month: "2-digit" }) === monthKey : nyKey(iso, { year: "numeric" }) === yearKey;
  const bookedMonth = signed.filter((row) => inRange(row.signed_at, "month")).reduce((sum, row) => sum + row.value_cents, 0);
  const collectedMonth = paid.filter((row) => inRange(row.paid_at, "month")).reduce((sum, row) => sum + row.amount_cents, 0);
  const bookedYear = signed.filter((row) => inRange(row.signed_at, "year")).reduce((sum, row) => sum + row.value_cents, 0);

  const inquiries = await all<{ id: string }>(
    `SELECT d.id FROM deals d JOIN pipelines p ON p.id = d.pipeline_id JOIN stages s ON s.id = d.stage_id
     WHERE s.name IN ('New Inquiry', 'Nurturing', 'Qualified')`,
  );
  const estimates = await all<{ id: string }>("SELECT id FROM estimates WHERE status = 'sent'");
  const consults = await all<{ id: string; starts_at: string; title: string; contact_id: string }>(
    `SELECT a.id, a.starts_at, COALESCE(d.title, c.first_name || ' ' || c.last_name) AS title, a.contact_id
     FROM appointments a
     JOIN contacts c ON c.id = a.contact_id
     LEFT JOIN deals d ON d.id = a.deal_id
     WHERE a.status = 'booked' AND a.starts_at >= ?
     ORDER BY a.starts_at ASC LIMIT 6`,
    [now.toISOString()],
  );
  const weddingStages = await all<{ name: string; count: number }>(
    `SELECT s.name AS name, COUNT(d.id) AS count
     FROM stages s
     JOIN pipelines p ON p.id = s.pipeline_id AND p.kind = ?
     LEFT JOIN deals d ON d.stage_id = s.id
     GROUP BY s.id
     ORDER BY s.position`,
    [tab.kind],
  );
  const weddingTotal = weddingStages.reduce((sum, stage) => sum + Number(stage.count), 0);
  const closed = weddingStages.filter((stage) => closedStages.has(stage.name)).reduce((sum, stage) => sum + Number(stage.count), 0);
  const closedPct = weddingTotal ? Math.round((closed / weddingTotal) * 100) : 0;
  const newCount = weddingStages.filter((stage) => newStages.has(stage.name)).reduce((sum, stage) => sum + Number(stage.count), 0);

  const deals = await all<{ id: string; title: string; value_cents: number; stage: string; contact_id: string; event_date: string }>(
    `SELECT d.id, d.title, d.value_cents, s.name AS stage, d.contact_id, d.event_date
     FROM deals d JOIN stages s ON s.id = d.stage_id
     ORDER BY d.updated_at DESC LIMIT 6`,
  );
  const inbox = await all<{ id: string; contact_id: string; subject: string; body: string; direction: string; created_at: string; name: string }>(
    `SELECT e.id, e.contact_id, e.subject, e.body, e.direction, e.created_at, c.first_name || ' ' || c.last_name AS name
     FROM email_log e JOIN contacts c ON c.id = e.contact_id
     ORDER BY e.created_at DESC LIMIT 4`,
  );
  const months: { key: string; label: string; cents: number }[] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(now.getTime());
    date.setMonth(date.getMonth() - offset);
    const key = nyKey(date.toISOString(), { year: "numeric", month: "2-digit" });
    const label = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short" }).format(date);
    const cents = signed.filter((row) => nyKey(row.signed_at, { year: "numeric", month: "2-digit" }) === key).reduce((sum, row) => sum + row.value_cents, 0);
    months.push({ key, label, cents });
  }
  const maxMonth = Math.max(...months.map((month) => month.cents), 1);

  const stats = [
    { label: "Open inquiries", value: String(inquiries.length), href: "/admin/opportunities", note: "New, all pipelines" },
    { label: "Estimates out", value: String(estimates.length), href: "/admin/estimates", note: "Waiting on a yes" },
    { label: "Consults ahead", value: String(consults.length), href: "/admin/calendar", note: "On the calendar" },
    { label: "Booked this month", value: formatMoney(bookedMonth), href: "/admin/contracts", note: "Signed or paid bookings" },
    { label: "Collected this month", value: formatMoney(collectedMonth), href: "/admin/invoices", note: "Paid invoices" },
    { label: "Booked this year", value: formatMoney(bookedYear), href: "/admin/contracts", note: "Signed or paid bookings" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-heading text-3xl">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Follow-ups, upcoming calls, and your pipelines. Times are Eastern.</p>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-[1.4fr_0.8fr]">
        <FollowUpList preview={process.env.STUDIO_STATIC_PREVIEW === "1"} rows={queue} now={now.toISOString()} />
        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <h2 className="font-medium">Coming up</h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {consults.map((item) => (
              <li key={item.id}>
                <Link className="font-medium hover:underline" href={`/admin/contacts/${item.contact_id}`}>{item.title}</Link>
                <span className="text-muted-foreground"> · {nyKey(item.starts_at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
              </li>
            ))}
            {consults.length === 0 ? <li className="text-muted-foreground">No consults ahead.</li> : null}
          </ul>
          <Link href="/admin/calendar" className="mt-3 inline-block text-sm text-primary underline">Calendar</Link>
        </section>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.4fr_0.8fr]">
        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Pipeline</h2>
            <Link href={`/admin/opportunities?pipeline=${tab.kind}`} className="text-sm text-primary underline">Open board</Link>
          </div>
          <nav aria-label="Pipeline" className="mt-3 flex flex-wrap gap-1.5">
            {pipelineTabs.map(item => (
              <Link key={item.kind} href={`/admin?pipeline=${item.kind}`} aria-current={item.kind === tab.kind ? "page" : undefined}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${item.kind === tab.kind ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:border-primary"}`}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2">
            {weddingStages.map((stage, index) => {
              const count = Number(stage.count);
              const pct = weddingTotal ? Math.round((count / weddingTotal) * 100) : 0;
              const width = Math.max(pct, count ? 8 : 0);
              return (
                <Link key={stage.name} href={`/admin/opportunities?pipeline=${tab.kind}`} className="block text-sm">
                  <span className="flex items-baseline justify-between gap-3">
                    <span>{stage.name}</span>
                    <span className="font-medium text-primary">{pct}% · {count}</span>
                  </span>
                  <span className="mt-1 block h-3 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${width}%`, opacity: Math.max(0.45, 1 - index * 0.05) }} />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1">
          <Link href={`/admin/opportunities?pipeline=${tab.kind}`} className="rounded-2xl border bg-card p-4 shadow-sm hover:border-primary">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">Total</p>
            <p className="mt-1 font-heading text-3xl text-primary">{weddingTotal}</p>
            <p className="text-xs text-muted-foreground">{tab.noun}</p>
          </Link>
          <Link href="/admin/contracts" className="rounded-2xl border bg-card p-4 shadow-sm hover:border-primary">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">Closed</p>
            <p className="mt-1 font-heading text-3xl text-primary">{closedPct}%</p>
            <p className="text-xs text-muted-foreground">{closed} booked or delivered</p>
          </Link>
          <Link href="/admin/contacts?sort=added" className="rounded-2xl border bg-card p-4 shadow-sm hover:border-primary">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">New</p>
            <p className="mt-1 font-heading text-3xl text-primary">{newCount}</p>
            <p className="text-xs text-muted-foreground">Still new or nurturing</p>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="rounded-2xl border bg-card p-4 shadow-sm hover:border-primary">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">{stat.label}</p>
            <p className="mt-2 font-heading text-2xl text-primary sm:text-3xl">{stat.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{stat.note}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Recent deals</h2>
            <Link href="/admin/opportunities" className="text-sm text-primary underline">View all</Link>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 font-medium">Deal</th>
                  <th className="py-2 font-medium">Stage</th>
                  <th className="py-2 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                {deals.map((deal) => (
                  <tr key={deal.id} className="border-t">
                    <td className="py-2">
                      <Link className="font-medium hover:underline" href={`/admin/contacts/${deal.contact_id}`}>{deal.title}</Link>
                      <div className="text-xs text-muted-foreground">{clientDate(deal.event_date)}</div>
                    </td>
                    <td className="py-2">{deal.stage}</td>
                    <td className="py-2 text-right">{formatMoney(deal.value_cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Inbox</h2>
            <Link href="/admin/conversations" className="text-sm text-primary underline">Open</Link>
          </div>
          <ul className="mt-3 flex flex-col gap-2">
            {inbox.map((message) => (
              <li key={message.id}>
                <Link href={`/admin/conversations?c=${message.contact_id}`} className="block rounded-xl bg-muted/50 px-3 py-2 hover:bg-muted">
                  <p className="text-sm font-medium">{message.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{message.direction === "inbound" ? "From them" : "From you"} · {message.subject}</p>
                </Link>
              </li>
            ))}
            {inbox.length === 0 ? <li className="text-sm text-muted-foreground">No messages yet.</li> : null}
          </ul>
        </section>
      </div>

      <div className="grid gap-3">
        <section className="rounded-2xl border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Signed value, last 6 months</h2>
            <Link href="/admin/contracts" className="text-sm text-primary underline">Contracts</Link>
          </div>
          <div className="mt-4 flex h-36 items-end gap-2">
            {months.map((month) => (
              <Link key={month.key} href="/admin/contracts" className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-muted-foreground">{month.cents ? formatMoney(month.cents) : ""}</span>
                <span className="w-full rounded-t bg-primary" style={{ height: `${Math.max(4, (month.cents / maxMonth) * 100)}%` }} />
                <span className="text-[10px] text-muted-foreground">{month.label}</span>
              </Link>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
}
