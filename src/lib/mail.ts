import { randomUUID } from "node:crypto";
import { appUrl } from "./auth";
import { connectionValue } from "./connections";

export type EmailStatus = "dry_run" | "sent" | "failed";

/** Wedding clients get the wedding sender (for example weddings@) when one is saved; everyone else gets the main one. */
export async function deliverEmail(to: string, subject: string, body: string, idempotencyKey?:string, options: { wedding?: boolean } = {}) {
  const key = await connectionValue("RESEND_API_KEY");
  if (!key) {
    console.info(`[email:dry-run] to=${to} subject=${subject}`);
    return { status: "dry_run" as const, providerId: null as string | null, error: null as string | null };
  }
  const from = (options.wedding ? await connectionValue("EMAIL_FROM_WEDDING") : "") || (await connectionValue("EMAIL_FROM")) || "DS Wedding Films <onboarding@resend.dev>";
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(idempotencyKey?{"Idempotency-Key": idempotencyKey}:{}),
      },
      body: JSON.stringify({ from, to: [to], subject, text: body }),
    });
  } catch {
    return { status: "failed" as const, providerId: null, error: "Could not reach the email provider." };
  }
  const payload = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!response.ok || !payload.id) {
    return {
      status: "failed" as const,
      providerId: null,
      error: payload.message || `Resend returned ${response.status}`,
    };
  }
  return { status: "sent" as const, providerId: payload.id ?? null, error: null };
}

export function mergeTemplate(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_, key: string) => vars[key] ?? "");
}

export function followUpDelayMs(step: "1" | "2" | "3" | "cold") {
  const configured = Number(process.env.FOLLOWUP_MINUTES);
  if (Number.isFinite(configured) && configured > 0) {
    const minutes = { "1": 1, "2": 2, "3": 3, cold: 4 }[step];
    return minutes * configured * 60 * 1000;
  }
  const days = { "1": 1, "2": 3, "3": 7, cold: 8 }[step];
  return days * 24 * 60 * 60 * 1000;
}

export function publicUrl(pathname: string) {
  return `${appUrl()}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}

export function newId() {
  return randomUUID();
}
