import { NextResponse } from "next/server";
import { adminEmail, passwordMatches, SESSION_COOKIE, signSession } from "@/lib/auth";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
  const email = (body?.email ?? "").trim().toLowerCase();
  const password = body?.password ?? "";
  if (email !== adminEmail().toLowerCase() || !(await passwordMatches(password))) {
    return NextResponse.json({ error: "That email or password is wrong." }, { status: 401 });
  }
  const forwarded = request.headers.get("x-forwarded-proto") ?? "";
  const secure = forwarded.split(",")[0]?.trim() === "https" || process.env.NODE_ENV === "production";
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, await signSession(), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  return response;
}
