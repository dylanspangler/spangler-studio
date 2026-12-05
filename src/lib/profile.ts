import { get, run } from "./db";
import { loadAvailability, type AvailabilitySettings } from "./calendar";
import { hashPassword, passwordMatches } from "./auth";

export type BusinessProfile = {
  businessName: string;
  email: string;
  phone: string;
  logoUrl: string;
  timezone: string;
  emailSignature: string;
};

const DEFAULT_PROFILE: BusinessProfile = {
  businessName: "Spangler Media",
  email: "dylan@spanglermediaco.com",
  phone: "(908) 335-5900",
  logoUrl: "",
  timezone: "America/New_York",
  emailSignature: "Dylan Spangler\nDS Wedding Films\nClinton, NJ",
};

export async function loadProfile(): Promise<BusinessProfile> {
  const row = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'profile'");
  if (!row) return DEFAULT_PROFILE;
  try {
    return { ...DEFAULT_PROFILE, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

/** Image type from the file's first bytes, not from what the browser claims. */
export function logoType(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

export async function loadLogo() {
  const row = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'brand_logo'");
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.value) as { type: string; data: string };
    const bytes = Buffer.from(parsed.data, "base64");
    return logoType(bytes) ? { type: logoType(bytes)!, bytes } : null;
  } catch {
    return null;
  }
}

export async function emailSignature() {
  const profile = await loadProfile();
  return profile.emailSignature.trim();
}

export async function saveProfile(form: FormData) {
  const current = await loadProfile();
  const availability = await loadAvailability();
  const profile: BusinessProfile = {
    businessName: String(form.get("businessName") || current.businessName).trim(),
    email: String(form.get("email") || current.email).trim(),
    phone: String(form.get("phone") || current.phone).trim(),
    logoUrl: current.logoUrl,
    timezone: String(form.get("timezone") || current.timezone),
    emailSignature: String(form.get("emailSignature") ?? current.emailSignature),
  };
  const logo = form.get("logo");
  if (logo instanceof File && logo.size > 0) {
    // Kept in the database: online hosts don't keep files written to their disk.
    if (logo.size > 1_000_000) throw new Error("Logo must be under 1 MB.");
    const bytes = Buffer.from(await logo.arrayBuffer());
    const type = logoType(bytes);
    if (!type) throw new Error("Logo must be a PNG, JPG or WebP image.");
    await run("INSERT INTO settings (key, value) VALUES ('brand_logo', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      [JSON.stringify({ type, data: bytes.toString("base64") })]);
    profile.logoUrl = `/api/brand-logo?v=${Date.now()}`;
  }
  await run(
    "INSERT INTO settings (key, value) VALUES ('profile', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [JSON.stringify(profile)],
  );
  const nextAvailability: AvailabilitySettings = {
    ...availability,
    timezone: profile.timezone,
    dayStart: String(form.get("dayStart") || availability.dayStart),
    dayEnd: String(form.get("dayEnd") || availability.dayEnd),
    minNoticeHours: Number(form.get("minNoticeHours") || availability.minNoticeHours),
    horizonDays: Number(form.get("horizonDays") || availability.horizonDays),
    weekdays: form.getAll("weekdays").map(String),
  };
  if (nextAvailability.weekdays.length === 0) nextAvailability.weekdays = availability.weekdays;
  await run(
    "INSERT INTO settings (key, value) VALUES ('availability', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [JSON.stringify(nextAvailability)],
  );

  const nextPassword = String(form.get("newPassword") || "");
  if (nextPassword) {
    const currentPassword = String(form.get("currentPassword") || "");
    const confirm = String(form.get("confirmPassword") || "");
    if (!(await passwordMatches(currentPassword))) throw new Error("Current password is wrong.");
    if (nextPassword.length < 8) throw new Error("Use at least 8 characters.");
    if (nextPassword !== confirm) throw new Error("New passwords do not match.");
    await run(
      "INSERT INTO settings (key, value) VALUES ('admin_password', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      [await hashPassword(nextPassword)],
    );
  }
  return profile;
}
