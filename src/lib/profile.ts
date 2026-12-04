import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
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
    if (logo.size > 2_000_000) throw new Error("Logo must be under 2 MB.");
    const ext = logo.type === "image/png" ? "png" : logo.type === "image/webp" ? "webp" : "jpg";
    const dir = path.join(process.cwd(), "public", "brand");
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, `logo.${ext}`), Buffer.from(await logo.arrayBuffer()));
    profile.logoUrl = `/brand/logo.${ext}?v=${Date.now()}`;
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
