import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "studio_session";

const DEV_EMAIL = "dylan@spanglermediaco.com";
const DEV_PASSWORD = "clinton-studio";
const DEV_SECRET = "dev-only-session-secret-change-me";

function readEnv(name: string) {
  const value = process.env[name];
  return value && value.length > 0 ? value : undefined;
}

export function adminEmail() {
  return readEnv("ADMIN_EMAIL") || DEV_EMAIL;
}

export function usingDefaultPassword() {
  return !readEnv("ADMIN_PASSWORD");
}

export function usingDefaultSecret() {
  return !readEnv("SESSION_SECRET");
}

function secret() {
  return new TextEncoder().encode(readEnv("SESSION_SECRET") || DEV_SECRET);
}

export async function passwordMatches(password: string) {
  if(process.env.NODE_ENV==="production" && (usingDefaultPassword() || usingDefaultSecret())) return false;
  let expected = readEnv("ADMIN_PASSWORD") || DEV_PASSWORD;
  try {
    const { get } = await import("./db");
    const saved = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'admin_password'");
    if (saved?.value) expected = saved.value;
  } catch {
    // Settings are not ready yet; the environment password still works.
  }
  if (password.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < password.length; i++) {
    mismatch |= password.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function signSession() {
  return new SignJWT({ role: "admin", email: adminEmail() })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(secret());
}

export async function readSessionToken(token: string | undefined) {
  if (!token || (process.env.NODE_ENV==="production" && usingDefaultSecret())) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.role !== "admin") return null;
    return payload;
  } catch {
    return null;
  }
}

export async function isAdmin() {
  const jar = await cookies();
  const session = await readSessionToken(jar.get(SESSION_COOKIE)?.value);
  return Boolean(session);
}

export function appUrl() {
  return (process.env.APP_URL || "http://127.0.0.1:4317").replace(/\/$/, "");
}
