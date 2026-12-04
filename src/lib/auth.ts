import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { SignJWT, jwtVerify } from "jose";

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;
const HASH_PREFIX = "scrypt$";

/** Stored form of a password: scrypt$<salt hex>$<hash hex>. The plain text is never saved. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `${HASH_PREFIX}${salt.toString("hex")}$${hash.toString("hex")}`;
}

async function verifyHash(password: string, stored: string) {
  const [, saltHex, hashHex] = stored.split("$");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  if (!expected.length) return false;
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

function plainEquals(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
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
  let saved: string | undefined;
  try {
    const { get } = await import("./db");
    saved = (await get<{ value: string }>("SELECT value FROM settings WHERE key = 'admin_password'"))?.value || undefined;
  } catch {
    // Settings are not ready yet; the environment password still works.
  }
  if (!saved) return plainEquals(password, readEnv("ADMIN_PASSWORD") || DEV_PASSWORD);
  if (saved.startsWith(HASH_PREFIX)) return verifyHash(password, saved);
  // A password saved before hashing existed: accept it, then replace it with its hash.
  if (!plainEquals(password, saved)) return false;
  try {
    const { run } = await import("./db");
    await run("UPDATE settings SET value = ? WHERE key = 'admin_password' AND value = ?", [await hashPassword(password), saved]);
  } catch {
    // The login still succeeds; the upgrade is retried next time.
  }
  return true;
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
