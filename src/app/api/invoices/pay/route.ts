import { NextResponse } from "next/server";
import { confirmStripeSession, markInvoicePaid, startStripeCheckout } from "@/lib/flows";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: string; sessionId?: string; mock?: boolean } | null;
  if (!body?.token) return NextResponse.json({ error: "Missing invoice." }, { status: 400 });
  try {
    if (body.sessionId) {
      const paid = await confirmStripeSession(body.token, body.sessionId);
      return NextResponse.json({ ok: true, paid });
    }
    if (body.mock) {
      if (process.env.STRIPE_SECRET_KEY || process.env.NODE_ENV==="production") {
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
