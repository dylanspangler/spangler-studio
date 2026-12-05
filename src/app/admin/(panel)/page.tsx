import { followUps } from "@/lib/follow-up-queue";
import { FollowUpList } from "@/components/admin/follow-up-list";
import Link from "next/link";
import { ArrowUpRightIcon, BanknoteIcon, ThumbsDownIcon, ThumbsUpIcon, CalendarClockIcon, FileTextIcon, InboxIcon, PenLineIcon, TrendingUpIcon } from "lucide-react";
import { all } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { clientDate, shortDate } from "@/lib/dates";
import { feedbackCounts, recentFeedback } from "@/lib/feedback";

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
    { label: "Open inquiries", value: String(inquiries.length), href: "/admin/opportunities", note: "New, all pipelines", icon: InboxIcon },
    { label: "Estimates out", value: String(estimates.length), href: "/admin/estimates", note: "Waiting on a yes", icon: FileTextIcon },
    { label: "Consults ahead", value: String(consults.length), href: "/admin/calendar", note: "On the calendar", icon: CalendarClockIcon },
    { label: "Booked this month", value: formatMoney(bookedMonth), href: "/admin/contracts", note: "Signed or paid bookings", icon: PenLineIcon },
    { label: "Collected this month", value: formatMoney(collectedMonth), href: "/admin/invoices", note: "Paid invoices", icon: BanknoteIcon },
    { label: "Booked this year", value: formatMoney(bookedYear), href: "/admin/contracts", note: "Signed or paid bookings", icon: TrendingUpIcon },
  ];
  const feedback = await recentFeedback(4);
  const feedbackTotals = await feedbackCounts();
  const initials = (title: string) => title.replace(/&/g, " ").split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]?.toUpperCase()).join("") || "•";
  const card = "rounded-2xl border bg-card p-5 shadow-sm";

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-heading text-3xl">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">Follow-ups, upcoming calls, and your pipelines. Times are Eastern.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className={`${card} flex items-start gap-4 hover:border-primary`}>
            <span aria-hidden className="studio-icon-tile"><stat.icon className="size-5" strokeWidth={1.75} /></span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold tracking-wide text-muted-foreground uppercase">{stat.label}</span>
              <span className="studio-number mt-1 block text-2xl sm:text-[1.75rem]">{stat.value}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{stat.note}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_0.8fr]">
        <FollowUpList preview={process.env.STUDIO_STATIC_PREVIEW === "1"} rows={queue} now={now.toISOString()} />
        <section className={card}>
          <div className="studio-card-head">
            <h2>Coming up</h2>
            <Link href="/admin/calendar" className="studio-chip-link">Calendar</Link>
          </div>
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {consults.map((item) => (
              <li key={item.id}>
                <Link className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-accent" href={`/admin/contacts/${item.contact_id}`}>
                  <span aria-hidden className="studio-avatar">{initials(item.title)}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{item.title}</span>
                    <span className="block text-xs text-muted-foreground">{nyKey(item.starts_at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                  </span>
                </Link>
              </li>
            ))}
            {consults.length === 0 ? <li className="px-2 py-2 text-muted-foreground">No consults ahead.</li> : null}
          </ul>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
        <section className={card}>
          <div className="studio-card-head">
            <h2>Pipeline</h2>
            <Link href={`/admin/opportunities?pipeline=${tab.kind}`} className="studio-chip-link">Open board <ArrowUpRightIcon className="size-3.5" aria-hidden /></Link>
          </div>
          <nav aria-label="Pipeline" className="mt-4 inline-flex flex-wrap gap-1 rounded-full bg-muted p-1">
            {pipelineTabs.map(item => (
              <Link key={item.kind} href={`/admin?pipeline=${item.kind}`} aria-current={item.kind === tab.kind ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${item.kind === tab.kind ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-background hover:text-primary"}`}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-5 flex flex-col gap-3">
            {weddingStages.map((stage) => {
              const count = Number(stage.count);
              const pct = weddingTotal ? Math.round((count / weddingTotal) * 100) : 0;
              const width = Math.max(pct, count ? 6 : 0);
              return (
                <Link key={stage.name} href={`/admin/opportunities?pipeline=${tab.kind}`} className="block rounded-lg text-sm">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{stage.name}</span>
                    <span className="text-xs font-semibold text-muted-foreground tabular-nums"><span className="text-primary">{count}</span> · {pct}%</span>
                  </span>
                  <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-accent">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
        <div className="grid grid-cols-1 content-start gap-4 sm:grid-cols-3 lg:grid-cols-1">
          <Link href={`/admin/opportunities?pipeline=${tab.kind}`} className={`${card} hover:border-primary`}>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Total</p>
            <p className="studio-number mt-1 text-3xl">{weddingTotal}</p>
            <p className="text-xs text-muted-foreground">{tab.noun}</p>
          </Link>
          <Link href="/admin/contracts" className={`${card} hover:border-primary`}>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Closed</p>
            <p className="studio-number mt-1 text-3xl">{closedPct}%</p>
            <p className="text-xs text-muted-foreground">{closed} booked or delivered</p>
          </Link>
          <Link href="/admin/contacts?sort=added" className={`${card} hover:border-primary`}>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">New</p>
            <p className="studio-number mt-1 text-3xl">{newCount}</p>
            <p className="text-xs text-muted-foreground">Still new or nurturing</p>
          </Link>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
        <section className={card}>
          <div className="studio-card-head">
            <h2>Recent deals</h2>
            <Link href="/admin/opportunities" className="studio-chip-link">View all</Link>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left">
                <tr>
                  <th className="py-2">Deal</th>
                  <th className="py-2">Stage</th>
                  <th className="py-2 text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {deals.map((deal) => (
                  <tr key={deal.id} className="border-t">
                    <td className="py-2 pr-3">
                      <span className="flex items-center gap-3">
                        <span aria-hidden className="studio-avatar max-sm:!hidden">{initials(deal.title)}</span>
                        <span className="min-w-0">
                          <Link className="font-medium hover:underline" href={`/admin/contacts/${deal.contact_id}`}>{deal.title}</Link>
                          <span className="block text-xs text-muted-foreground">{clientDate(deal.event_date)}</span>
                        </span>
                      </span>
                    </td>
                    <td className="py-2 pr-3"><span className="inline-flex rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-accent-foreground">{deal.stage}</span></td>
                    <td className="py-2 text-right font-semibold tabular-nums">{formatMoney(deal.value_cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className={card}>
          <div className="studio-card-head">
            <h2>Inbox</h2>
            <Link href="/admin/conversations" className="studio-chip-link">Open</Link>
          </div>
          <ul className="mt-3 flex flex-col gap-1">
            {inbox.map((message) => (
              <li key={message.id}>
                <Link href={`/admin/conversations?c=${message.contact_id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-accent">
                  <span aria-hidden className="studio-avatar">{initials(message.name)}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{message.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{message.direction === "inbound" ? "From them" : "From you"} · {message.subject}</span>
                  </span>
                </Link>
              </li>
            ))}
            {inbox.length === 0 ? <li className="px-2 py-2 text-sm text-muted-foreground">No messages yet.</li> : null}
          </ul>
        </section>
      </div>

      {feedback.length ? (
        <section className={card}>
          <div className="studio-card-head">
            <h2>Booking experience</h2>
            <span className="flex gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--studio-success-soft)] px-2.5 py-1 text-[var(--studio-success)]"><ThumbsUpIcon className="size-3.5" aria-hidden /> {feedbackTotals.good} good</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--studio-error-soft)] px-2.5 py-1 text-[var(--studio-error)]"><ThumbsDownIcon className="size-3.5" aria-hidden /> {feedbackTotals.bad} not great</span>
            </span>
          </div>
          <ul className="mt-3 flex flex-col gap-1">
            {feedback.map((item) => (
              <li key={item.contact_id + item.updated_at}>
                <Link href={`/admin/contacts/${item.contact_id}`} className="flex items-start gap-3 rounded-xl px-2 py-2 hover:bg-accent">
                  <span aria-hidden className="studio-avatar">{initials(item.name)}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{item.name} · {item.rating === "good" ? "Good" : "Not great"} <span className="font-normal text-muted-foreground">· {shortDate(item.updated_at)}</span></span>
                    {item.comment ? <span className="block text-sm text-muted-foreground">&ldquo;{item.comment}&rdquo;</span> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={card}>
        <div className="studio-card-head">
          <h2>Signed value, last 6 months</h2>
          <Link href="/admin/contracts" className="studio-chip-link">Contracts</Link>
        </div>
        <div className="relative mt-5 h-44">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-5 bottom-5 flex flex-col justify-between">
            {[0, 1, 2, 3].map((line) => <span key={line} className="block border-t border-dashed border-border" />)}
          </div>
          <div className="relative flex h-full items-end gap-2 sm:gap-4">
            {months.map((month, index) => {
              const latest = index === months.length - 1;
              return (
                <Link key={month.key} href="/admin/contracts" className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[11px] font-medium text-muted-foreground tabular-nums">{month.cents ? formatMoney(month.cents) : ""}</span>
                  <span className="flex min-h-0 w-full flex-1 items-end justify-center"><span className={`block w-full max-w-14 rounded-t-lg rounded-b-sm ${latest ? "bg-primary" : "bg-[#d5e3ea]"}`} style={{ height: `${Math.max(4, (month.cents / maxMonth) * 100)}%` }} /></span>
                  <span className={`text-[11px] ${latest ? "font-semibold text-primary" : "text-muted-foreground"}`}>{month.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
