import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AnimatedCheck } from "@/components/success-moment";
import { get } from "@/lib/db";
import { confirmStripeSession } from "@/lib/flows";
import { formatMoney } from "@/lib/money";
import { ExperienceCheck } from "@/components/experience-check";
import { existingFeedback } from "@/lib/feedback";
import { connectionValue } from "@/lib/connections";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Payment received" }, robots: { index: false, follow: false } };

function longDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", dateStyle: "long" }).format(new Date(`${date}T12:00:00Z`));
}

export default async function ConfirmedPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const returningFromCheckout = Boolean(query.session_id && (await connectionValue("STRIPE_SECRET_KEY")));
  if (returningFromCheckout) {
    await confirmStripeSession(token, query.session_id!).catch(() => null);
  }
  const invoice = await get<{ id: string; title: string; status: string; deal_id: string | null; kind: string | null; amount_cents: number }>(
    "SELECT id, title, status, deal_id, kind, amount_cents FROM invoices WHERE token = ?",
    [token],
  );
  if (!invoice) notFound();
  const deal = invoice.deal_id
    ? await get<{ title: string; event_date: string; venue: string; kind: string }>(
        "SELECT d.title, d.event_date, d.venue, p.kind FROM deals d JOIN pipelines p ON p.id = d.pipeline_id WHERE d.id = ?",
        [invoice.deal_id],
      )
    : null;
  const wedding = !deal || deal.kind === "wedding";
  const brand = wedding ? "DS Wedding Films" : "Spangler Media";

  if (invoice.status !== "paid") {
    // Back from Stripe before its confirmation arrived: never send the client to a page that offers to charge them again.
    if (!returningFromCheckout) redirect(`/pay/${token}`);
    return (
      <div className="min-h-screen bg-[#f6f4f1]">
        <meta httpEquiv="refresh" content="6" />
        <div className="mx-auto max-w-xl px-4 py-20 text-center" role="status">
          <div className="mx-auto size-14 animate-spin rounded-full border-4 border-[#0c5270]/20 border-t-[#0c5270] motion-reduce:animate-none" aria-hidden />
          <h1 className="mt-6 font-serif text-3xl">Confirming your payment…</h1>
          <p className="mt-3 text-neutral-700">
            Your card went through Stripe and we are waiting for the confirmation. This page updates by itself.
            Please don&apos;t pay again. If this takes more than a few minutes, reply to Dylan&apos;s email and he will check it for you.
          </p>
        </div>
      </div>
    );
  }

  const deposit = invoice.kind === "deposit" || invoice.title.startsWith("50% deposit");
  const feedback = deposit ? await existingFeedback(invoice.id) : null;
  return (
    <div className="min-h-screen bg-[#f6f4f1]">
      <div className="mx-auto max-w-xl px-4 py-16" role="status">
        <AnimatedCheck />
        <p className="success-rise mt-6 text-center text-[11px] tracking-[0.22em] uppercase text-[#0c5270]" style={{ animationDelay: "0.5s" }}>{brand} · Payment received</p>
        <h1 className="success-rise mt-3 text-center font-serif text-4xl" style={{ animationDelay: "0.55s" }}>
          {deposit && wedding ? "You're officially booked." : deposit ? "You're booked." : "Thank you, your payment is in."}
        </h1>
        <p className="success-rise mt-4 text-center text-neutral-800" style={{ animationDelay: "0.65s" }}>
          {formatMoney(invoice.amount_cents)} received for {invoice.title}.
        </p>
        {deposit ? (
          <div className="success-rise mt-8 border border-neutral-200 bg-white p-6" style={{ animationDelay: "0.75s" }}>
            <p className="text-neutral-800">
              {deal?.title || (wedding ? "Your wedding" : "Your project")} is saved on Dylan&apos;s calendar
              {deal?.event_date ? ` for ${longDate(deal.event_date)}` : ""}
              {deal?.venue ? ` at ${deal.venue}` : ""}.
            </p>
            <h2 className="mt-6 font-serif text-2xl">What happens next</h2>
            {wedding ? (
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-neutral-800">
                <li>You can reach out at any time with questions.</li>
                <li>About 30 days before the wedding, you&apos;ll get a questionnaire about the day and the timeline, along with the second payment.</li>
                <li>We can schedule one more call before the wedding to go over last-minute details.</li>
              </ol>
            ) : (
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-neutral-800">
                <li>Dylan will confirm the shoot details and anything he needs from you before the day.</li>
                <li>Reach out any time with questions.</li>
              </ol>
            )}
          </div>
        ) : null}
        {deposit ? (
          <div className="success-rise mt-6" style={{ animationDelay: "0.8s" }}>
            <ExperienceCheck token={token} initial={feedback} wedding={wedding} preview={process.env.STUDIO_STATIC_PREVIEW === "1"} />
          </div>
        ) : null}
        <p className="success-rise mt-8 text-center text-sm" style={{ animationDelay: "0.85s" }}>
          <Link className="underline" href={wedding ? "/" : "/media"}>Back to {brand}</Link>
        </p>
      </div>
    </div>
  );
}
