import { NextResponse } from "next/server";
import { saveQuestionnaire } from "@/lib/flows";
import { allowAttempt, clientAddress } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: string; answers?: Record<string, string> } | null;
  if (typeof body?.token !== "string" || !body.answers || typeof body.answers !== "object" || Array.isArray(body.answers)) {
    return NextResponse.json({ error: "Missing answers." }, { status: 400 });
  }
  const entries = Object.entries(body.answers);
  if (entries.length > 200 || entries.some(([key, value]) => key.length > 100 || typeof value !== "string" || value.length > 10_000)) {
    return NextResponse.json({ error: "Some answers are too long. Shorten them and try again." }, { status: 400 });
  }
  if (!(await allowAttempt(`questionnaire:${clientAddress(request)}`, 30, 60))) {
    return NextResponse.json({ error: "Too many saves in a short time. Please wait a few minutes." }, { status: 429 });
  }
  try {
    await saveQuestionnaire(body.token, body.answers);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
