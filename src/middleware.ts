import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const DEV_SECRET = "dev-only-session-secret-change-me";

function sessionSecret() {
  const value = process.env["SESSION_SECRET"];
  return new TextEncoder().encode(value && value.length > 0 ? value : DEV_SECRET);
}

function requestHost(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-host");
  const raw = (forwarded || request.headers.get("host") || "").split(",")[0]?.trim() ?? "";
  return raw.split(":")[0]?.toLowerCase() ?? "";
}

function isStudioHost(host: string) {
  if (host === "studio.spanglermediaco.com" || host === "studio.dsweddingfilm.com" || host.endsWith(".vercel.app") || host.endsWith(".workers.dev")) return true;
  const appUrl = process.env.APP_URL;
  if (!appUrl) return false;
  try {
    return new URL(appUrl).hostname.toLowerCase() === host;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/") {
    if (!isStudioHost(requestHost(request))) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // A change to studio data must come from the studio's own pages. Browsers send Origin on these requests,
  // so a page on another site cannot make a signed-in browser act on the studio.
  if (pathname.startsWith("/api/admin/") && request.method !== "GET" && request.method !== "HEAD") {
    const origin = request.headers.get("origin");
    let sameSite = false;
    try {
      sameSite = !!origin && new URL(origin).hostname.toLowerCase() === requestHost(request);
    } catch {
      sameSite = false;
    }
    if (!sameSite) return NextResponse.json({ error: "This request must come from the studio itself." }, { status: 403 });
  }
  if (pathname === "/admin/login" || pathname === "/api/admin/login") {
    return NextResponse.next();
  }
  const token = request.cookies.get("studio_session")?.value;
  let ok = false;
  if (token && (process.env.NODE_ENV!=="production" || process.env.SESSION_SECRET)) {
    try {
      const { payload } = await jwtVerify(token, sessionSecret());
      ok = payload.role === "admin";
    } catch {
      ok = false;
    }
  }
  if (ok) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/", "/admin/:path*", "/api/admin/:path*"],
};
