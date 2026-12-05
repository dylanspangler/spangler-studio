// Keys for outside services (Stripe, Resend), saved from the Connections page.
// Values are encrypted with AES-256-GCM before they reach the database. The encryption key is derived
// from SESSION_SECRET, which lives only in the host settings (Cloudflare), so a copy of the database alone cannot reveal them.
// A value set in the server environment always wins over a saved one.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { get, run } from "./db";

export const connectionNames = [
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_ALLOW_LIVE",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "EMAIL_FROM_WEDDING",
] as const;
export type ConnectionName = (typeof connectionNames)[number];

const DEV_SECRET = "spangler-studio-local-development-secret";
const cacheMs = 30_000;
const cache = new Map<ConnectionName, { value: string; until: number }>();

function encryptionKey() {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret && process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be set in Cloudflare before keys can be saved.");
  return Buffer.from(hkdfSync("sha256", secret || DEV_SECRET, "spangler-studio", "connections-v1", 32));
}

export function encryptValue(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(".");
}

/** Returns null when the value cannot be read, for example after SESSION_SECRET was changed. */
export function decryptValue(sealed: string) {
  try {
    const [version, iv, tag, data] = sealed.split(".");
    if (version !== "v1" || !iv || !tag || !data) return null;
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

async function storedRaw(name: ConnectionName) {
  return (await get<{ value: string }>("SELECT value FROM settings WHERE key = ?", [`connection:${name}`]))?.value ?? null;
}

/** The value to use: the server environment first, then the saved, encrypted one. Empty when neither is set. */
export async function connectionValue(name: ConnectionName): Promise<string> {
  const fromEnv = process.env[name]?.trim();
  if (fromEnv) return fromEnv;
  const hit = cache.get(name);
  if (hit && hit.until > Date.now()) return hit.value;
  const raw = await storedRaw(name).catch(() => null);
  const value = raw ? decryptValue(raw) ?? "" : "";
  cache.set(name, { value, until: Date.now() + cacheMs });
  return value;
}

export async function saveConnectionValue(name: ConnectionName, value: string) {
  if (!connectionNames.includes(name)) throw new Error("Unknown connection.");
  const clean = value.trim();
  if (!clean) await run("DELETE FROM settings WHERE key = ?", [`connection:${name}`]);
  else await run("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [`connection:${name}`, encryptValue(clean)]);
  cache.delete(name);
}

export type ConnectionState = {
  source: "environment" | "saved" | "none" | "unreadable";
  /** Last four characters only, for keys. Never the whole value. */
  hint: string;
};

export async function connectionState(name: ConnectionName, showWhole = false): Promise<ConnectionState> {
  const fromEnv = process.env[name]?.trim();
  const mask = (value: string) => (showWhole ? value : value.length > 8 ? `…${value.slice(-4)}` : "saved");
  if (fromEnv) return { source: "environment", hint: mask(fromEnv) };
  const raw = await storedRaw(name).catch(() => null);
  if (!raw) return { source: "none", hint: "" };
  const value = decryptValue(raw);
  return value === null ? { source: "unreadable", hint: "" } : { source: "saved", hint: mask(value) };
}

export function clearConnectionCache() {
  cache.clear();
}

/** Checks a Stripe secret key against Stripe without charging anything. */
export async function checkStripeKey(key: string) {
  if (!/^(sk|rk)_(test|live)_[A-Za-z0-9]+$/.test(key)) return { ok: false, message: "That doesn't look like a Stripe secret key. It starts with sk_test_ or sk_live_." };
  try {
    const response = await fetch("https://api.stripe.com/v1/balance", { headers: { Authorization: `Bearer ${key}` } });
    if (response.ok) return { ok: true, message: key.includes("_live_") ? "Stripe accepted the live key." : "Stripe accepted the test key." };
    return { ok: false, message: response.status === 401 ? "Stripe rejected this key." : `Stripe answered ${response.status}.` };
  } catch {
    return { ok: false, message: "Could not reach Stripe." };
  }
}

/** Checks a Resend key and, when the key may read domains, whether the sender's domain is verified. */
export async function checkResendKey(key: string, from: string) {
  if (!/^re_[A-Za-z0-9_]+$/.test(key)) return { ok: false, message: "That doesn't look like a Resend key. It starts with re_." };
  const domain = /@([^>\s]+)>?\s*$/.exec(from)?.[1]?.toLowerCase() ?? "";
  try {
    const response = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${key}` } });
    if (response.status === 401 && /restricted/i.test(await response.text())) {
      return { ok: true, message: "Resend accepted the key (sending only, so the domain check was skipped)." };
    }
    if (!response.ok) return { ok: false, message: response.status === 401 || response.status === 403 ? "Resend rejected this key." : `Resend answered ${response.status}.` };
    const list = (await response.json()) as { data?: { name: string; status: string }[] };
    const match = list.data?.find(item => item.name.toLowerCase() === domain);
    if (!domain) return { ok: true, message: "Resend accepted the key. Add the sender address below." };
    if (!match) return { ok: false, message: `Resend accepted the key, but ${domain} isn't added in Resend yet, so emails from it will be refused.` };
    if (match.status !== "verified") return { ok: false, message: `Resend accepted the key, but ${domain} is "${match.status}". Finish its DNS records in Resend.` };
    return { ok: true, message: `Resend accepted the key and ${domain} is verified.` };
  } catch {
    return { ok: false, message: "Could not reach Resend." };
  }
}
