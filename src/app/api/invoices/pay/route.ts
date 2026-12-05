import { NextResponse } from "next/server";
import { get } from "@/lib/db";
import { acknowledgeInvoiceTerms, confirmStripeSession, markInvoicePaid, startStripeCheckout } from "@/lib/flows";
import { clientAddress } from "@/lib/rate-limit";
import { realtorTermsText, realtorTermsVersion } from "@/lib/terms";
import { connectionValue } from "@/lib/connections";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: string; sessionId?: string; mock?: boolean; acknowledged?: boolean; acknowledgeOnly?: boolean } | null;
  if (!body?.token) return NextResponse.json({ error: "Missing invoice." }, { status: 400 });
  try {
    if (body.sessionId) {
      const paid = await confirmStripeSession(body.token, body.sessionId);
      return NextResponse.json({ ok: true, paid });
    }
    const terms = await get<{ ack_required: number; ack_at: string | null; status: string }>("SELECT ack_required, ack_at, status FROM invoices WHERE token = ?", [body.token]);
    if (!terms) return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    if (Number(terms.ack_required) === 1 && !terms.ack_at && terms.status !== "paid") {
      if (body.acknowledged !== true) return NextResponse.json({ error: "Please read and acknowledge the service terms first." }, { status: 400 });
      await acknowledgeInvoiceTerms(body.token, clientAddress(request), `${realtorTermsVersion}\n${realtorTermsText()}`);
    }
    if (body.acknowledgeOnly) return NextResponse.json({ ok: true, acknowledged: true });
    if (body.mock) {
      if ((await connectionValue("STRIPE_SECRET_KEY")) || process.env.NODE_ENV==="production") {
        return NextResponse.json({ error: "Stripe is configured. Use checkout." }, { status: 400 });
      }
      await markInvoicePaid(body.token, "local test mode");
      return NextResponse.json({ ok: true, paid: true });
    }
    const origin = new URL(request.url).origin;
    const checkout = await startStripeCheckout(body.token, origin);
    return NextResponse.json({ ok: true, ...checkout });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment could not start.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
