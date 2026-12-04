import { NextResponse } from "next/server";
import { acceptEstimate } from "@/lib/flows";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  if (!body?.token) return NextResponse.json({ error: "Missing estimate." }, { status: 400 });
  try {
    const result = await acceptEstimate(body.token);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not accept the estimate.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
