import { NextResponse } from "next/server";
import { signContract } from "@/lib/flows";

function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: string; signerName?: string; agreed?: boolean } | null;
  if (typeof body?.token !== "string" || typeof body.signerName !== "string" || body.agreed !== true) {
    return NextResponse.json({ error: "Confirm that you agree and type your name to sign." }, { status: 400 });
  }
  try {
    const result = await signContract(body.token, body.signerName, clientIp(request));
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not sign.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
