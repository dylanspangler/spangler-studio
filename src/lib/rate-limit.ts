import { all, run } from "./db";

let ready: Promise<void> | null = null;

function table() {
  ready ??= run(`CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    window_start TEXT NOT NULL
  )`);
  return ready;
}

/** The visitor's address as the hosting proxy reports it. */
export function clientAddress(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "unknown";
}

/**
 * Counts one attempt for `key` and says whether it is still within `limit` attempts per `windowMinutes`.
 * The count and the check are one statement, so simultaneous requests cannot both slip under the limit.
 */
export async function allowAttempt(key: string, limit: number, windowMinutes: number, at = new Date()) {
  await table();
  const nowIso = at.toISOString();
  const windowStart = new Date(at.getTime() - windowMinutes * 60_000).toISOString();
  const rows = await all<{ count: number }>(
    `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start < ? THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start < ? THEN excluded.window_start ELSE rate_limits.window_start END
     RETURNING count`,
    [key, nowIso, windowStart, windowStart],
  );
  if (Math.random() < 0.02) {
    await run("DELETE FROM rate_limits WHERE window_start < ?", [new Date(at.getTime() - 24 * 3_600_000).toISOString()]).catch(() => null);
  }
  return Number(rows[0]?.count ?? 1) <= limit;
}

/** Whether `key` is already past `limit` in the current window, without counting an attempt. */
export async function isLimited(key: string, limit: number, windowMinutes: number, at = new Date()) {
  await table();
  const windowStart = new Date(at.getTime() - windowMinutes * 60_000).toISOString();
  const rows = await all<{ count: number }>("SELECT count FROM rate_limits WHERE key = ? AND window_start >= ?", [key, windowStart]);
  return Number(rows[0]?.count ?? 0) >= limit;
}

export async function clearAttempts(key: string) {
  await table();
  await run("DELETE FROM rate_limits WHERE key = ?", [key]);
}
