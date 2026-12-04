import { NextResponse } from "next/server";
import { saveQuestionnaire } from "@/lib/flows";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: string; answers?: Record<string, string> } | null;
  if (!body?.token || !body.answers) return NextResponse.json({ error: "Missing answers." }, { status: 400 });
  try {
    await saveQuestionnaire(body.token, body.answers);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
