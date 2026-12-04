import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { get } from "@/lib/db";
import { confirmStripeSession } from "@/lib/flows";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "You're booked" } };

export default async function ConfirmedPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  if (query.session_id && process.env.STRIPE_SECRET_KEY) {
    await confirmStripeSession(token, query.session_id).catch(() => null);
  }
  const invoice = await get<{ title: string; status: string; deal_id: string | null; kind: string | null }>(
    "SELECT title, status, deal_id, kind FROM invoices WHERE token = ?",
    [token],
  );
  if (!invoice) notFound();
  if (invoice.status !== "paid") redirect(`/pay/${token}`);
  if (invoice.kind !== "deposit" && !invoice.title.startsWith("50% deposit")) redirect(`/pay/${token}`);
  const deal = invoice.deal_id
    ? await get<{ title: string; event_date: string; venue: string }>("SELECT title, event_date, venue FROM deals WHERE id = ?", [invoice.deal_id])
    : null;
  return (
    <div className="min-h-screen bg-[#f6f4f1]">
      <div className="mx-auto max-w-xl px-4 py-16">
        <p className="text-[11px] tracking-[0.22em] uppercase text-[#0c5270]">DS Wedding Films</p>
        <h1 className="mt-3 font-serif text-4xl">We are so happy you chose to work with us.</h1>
        <p className="mt-4 text-neutral-800">
          {deal?.title || "Your wedding"} is saved on Dylan&apos;s calendar
          {deal?.event_date ? ` for ${deal.event_date}` : ""}
          {deal?.venue ? ` at ${deal.venue}` : ""}. The first deposit is paid.
        </p>
        <h2 className="mt-8 font-serif text-2xl">What happens next</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-neutral-800">
          <li>You can reach out at any time with questions.</li>
          <li>We will reach out by email 30 days before the wedding with a questionnaire about the day and the timeline, along with the second payment.</li>
          <li>We can schedule one more call leading up to your wedding to go over any last-minute questions and details.</li>
        </ul>
        <p className="mt-8 text-sm">
          <Link className="underline" href="/">Back to DS Wedding Films</Link>
        </p>
      </div>
    </div>
  );
}
