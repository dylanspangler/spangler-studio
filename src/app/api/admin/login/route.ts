import { NextResponse } from "next/server";
import { adminEmail, passwordMatches, SESSION_COOKIE, signSession } from "@/lib/auth";
import { allowAttempt, clearAttempts, clientAddress, isLimited } from "@/lib/rate-limit";

// Five wrong passwords from one address lock that address out for 15 minutes;
// fifty from anywhere lock every address out, which stops guessing spread across many addresses.
const PER_ADDRESS = 5, OVERALL = 50, MINUTES = 15;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
  const email = (body?.email ?? "").trim().toLowerCase();
  const password = body?.password ?? "";
  const addressKey = `login:${clientAddress(request)}`;
  if (await isLimited(addressKey, PER_ADDRESS, MINUTES) || await isLimited("login:all", OVERALL, MINUTES)) {
    return NextResponse.json({ error: "Too many sign-in attempts. Wait 15 minutes and try again." }, { status: 429 });
  }
  if (email !== adminEmail().toLowerCase() || !(await passwordMatches(password))) {
    await allowAttempt(addressKey, PER_ADDRESS, MINUTES);
    await allowAttempt("login:all", OVERALL, MINUTES);
    return NextResponse.json({ error: "That email or password is wrong." }, { status: 401 });
  }
  await clearAttempts(addressKey);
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
