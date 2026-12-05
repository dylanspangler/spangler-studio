import { NextResponse } from "next/server";
import { saveFeedback } from "@/lib/feedback";
import { allowAttempt, clientAddress } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!(await allowAttempt(`feedback:${clientAddress(request)}`, 20, 60))) {
    return NextResponse.json({ error: "Too many tries. Please try again later." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { token?: unknown; rating?: unknown; comment?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token : "";
  const rating = body?.rating === "good" || body?.rating === "bad" ? body.rating : null;
  if (!token || !rating) return NextResponse.json({ error: "Choose good or not great." }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, ...(await saveFeedback(token, rating, typeof body?.comment === "string" ? body.comment : "")) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save that." }, { status: 400 });
  }
}
