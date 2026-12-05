import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient, type Client, type InValue } from "@libsql/client";

let client: Client | null = null;
let ready: Promise<void> | null = null;

export function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const file = path.join(process.cwd(), "data", "studio.db");
  return `file:${file}`;
}

/** True when running on Cloudflare Workers, where there is no local disk for a database file. */
export function onCloudflare() {
  return typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
}

export function databaseSetupError() {
  if ((process.env.VERCEL || onCloudflare()) && !process.env.DATABASE_URL) {
    return "This deployment needs DATABASE_URL (a free Turso libsql database) in the Cloudflare settings. A local database file can't be kept online.";
  }
  return null;
}

function getClient() {
  if (client) return client;
  const url = databaseUrl();
  if (url.startsWith("file:")) {
    mkdirSync(path.dirname(url.slice("file:".length)), { recursive: true });
  }
  client = createClient({
    url,
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });
  return client;
}

export async function atomic(statements: {sql:string;args:InValue[]}[]) {
  await ensureDb();
  return getClient().batch(statements,"write");
}
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS project_access (deal_id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, preferred_package TEXT)`,
  `CREATE TABLE IF NOT EXISTS client_reminders (id TEXT PRIMARY KEY, state TEXT NOT NULL, touched TEXT NOT NULL)`,

  `CREATE TABLE IF NOT EXISTS contacts (
    id TEXT PRIMARY KEY,
    first_name TEXT NOT NULL DEFAULT '',
    last_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    company TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '[]',
    custom_fields TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS pipelines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL,
    position INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS stages (
    id TEXT PRIMARY KEY,
    pipeline_id TEXT NOT NULL,
    name TEXT NOT NULL,
    position INTEGER NOT NULL,
    kind TEXT NOT NULL DEFAULT 'open'
  )`,
  `CREATE TABLE IF NOT EXISTS deals (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    pipeline_id TEXT NOT NULL,
    stage_id TEXT NOT NULL,
    title TEXT NOT NULL,
    value_cents INTEGER NOT NULL DEFAULT 0,
    package_name TEXT NOT NULL DEFAULT '',
    event_date TEXT NOT NULL DEFAULT '',
    venue TEXT NOT NULL DEFAULT '',
    booking_token TEXT NOT NULL UNIQUE,
    nurture_stopped INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS activities (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    deal_id TEXT,
    type TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    deal_id TEXT,
    starts_at TEXT NOT NULL,
    ends_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'booked',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS email_templates (
    key TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS email_log (
    id TEXT PRIMARY KEY,
    contact_id TEXT,
    deal_id TEXT,
    template_key TEXT,
    to_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT NOT NULL,
    provider_id TEXT,
    error TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS automation_jobs (
    id TEXT PRIMARY KEY,
    workflow TEXT NOT NULL,
    step TEXT NOT NULL,
    deal_id TEXT,
    contact_id TEXT,
    run_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    detail TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    finished_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS contract_templates (
    key TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    body TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS contracts (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    deal_id TEXT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'sent',
    token TEXT NOT NULL UNIQUE,
    signer_name TEXT,
    signed_at TEXT,
    signer_ip TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    deal_id TEXT,
    contract_id TEXT,
    title TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    token TEXT NOT NULL UNIQUE,
    stripe_session_id TEXT,
    paid_at TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS deliveries (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    deal_id TEXT,
    slug TEXT NOT NULL UNIQUE,
    couple_names TEXT NOT NULL,
    wedding_date TEXT NOT NULL DEFAULT '',
    venue TEXT NOT NULL DEFAULT '',
    highlight_1080 TEXT NOT NULL DEFAULT '',
    highlight_4k TEXT NOT NULL DEFAULT '',
    ceremony TEXT NOT NULL DEFAULT '',
    reception TEXT NOT NULL DEFAULT '',
    published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS questionnaires (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    deal_id TEXT,
    token TEXT NOT NULL UNIQUE,
    answers TEXT NOT NULL DEFAULT '{}',
    submitted_at TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS deals_stage ON deals(stage_id)`,
  `CREATE INDEX IF NOT EXISTS deals_contact ON deals(contact_id)`,
  `CREATE INDEX IF NOT EXISTS activities_contact ON activities(contact_id)`,
  `CREATE INDEX IF NOT EXISTS jobs_due ON automation_jobs(status, run_at)`,
];

/** Used by the first-boot seed, which runs inside ensureDb and must not re-enter it. */
export async function rawAll<T>(sql: string, args: InValue[] = []) {
  const result = await getClient().execute({ sql, args });
  return result.rows as unknown as T[];
}

export async function rawRun(sql: string, args: InValue[] = []) {
  await getClient().execute({ sql, args });
}

export async function all<T>(sql: string, args: InValue[] = []) {
  await ensureDb();
  return rawAll<T>(sql, args);
}

export async function get<T>(sql: string, args: InValue[] = []) {
  const rows = await all<T>(sql, args);
  return rows[0] ?? null;
}

export async function run(sql: string, args: InValue[] = []) {
  await ensureDb();
  await rawRun(sql, args);
}

export async function ensureDb() {
  if (!ready) {
    ready = (async () => {
      const db = getClient();
      for (const statement of SCHEMA) {
        await db.execute(statement);
      }
      for (const statement of [
        "ALTER TABLE appointments ADD COLUMN booking_phone TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE appointments ADD COLUMN google_calendar_id TEXT",
        "ALTER TABLE appointments ADD COLUMN calendar_revision INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE appointments ADD COLUMN calendar_synced_revision INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE email_log ADD COLUMN direction TEXT NOT NULL DEFAULT 'outbound'",
        "ALTER TABLE contracts ADD COLUMN viewed_at TEXT",
        "ALTER TABLE contracts ADD COLUMN estimate_id TEXT",
        "ALTER TABLE contracts ADD COLUMN snapshot_json TEXT",
        "ALTER TABLE invoices ADD COLUMN due_at TEXT",
        "ALTER TABLE invoices ADD COLUMN kind TEXT NOT NULL DEFAULT 'custom'",
        "ALTER TABLE invoices ADD COLUMN sent_at TEXT",
        "ALTER TABLE invoices ADD COLUMN details_json TEXT",
        "ALTER TABLE email_templates ADD COLUMN category TEXT NOT NULL DEFAULT 'email'",
        "ALTER TABLE questionnaires ADD COLUMN sent_at TEXT",
        "ALTER TABLE questionnaires ADD COLUMN reminder_sent_at TEXT",
        "ALTER TABLE deals ADD COLUMN deposit_cents INTEGER",
        "ALTER TABLE deals ADD COLUMN package_details TEXT",
        "ALTER TABLE deliveries ADD COLUMN kind TEXT NOT NULL DEFAULT 'wedding'",
        "ALTER TABLE deliveries ADD COLUMN links_json TEXT NOT NULL DEFAULT '[]'",
        "ALTER TABLE invoices ADD COLUMN ack_required INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE invoices ADD COLUMN ack_at TEXT",
        "ALTER TABLE invoices ADD COLUMN ack_ip TEXT",
        "ALTER TABLE invoices ADD COLUMN ack_terms TEXT",
      ]) {
        try {
          await db.execute(statement);
        } catch {
          // Column already exists.
        }
      }
      await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS contracts_estimate ON contracts(estimate_id)");
      await db.execute(`CREATE TABLE IF NOT EXISTS workflows (
        key TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        trigger_label TEXT NOT NULL,
        steps TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1
      )`);
      await db.execute(`INSERT OR IGNORE INTO workflows(key,name,description,trigger_label,steps,enabled) VALUES
      ('client_call_reminders','Consultation reminders','Email the couple before a booked call.','Within 24 hours of a call','["Send the call time and a private manage-booking link."]',0),
      ('client_payment_reminders','Payment reminders','Remind clients about open invoices.','Three days before due and once after due','["Link to the unpaid invoice.","Stop when paid."]',0),
      ('after_delivery','After delivery','Two weeks after a client''s films are published, thank them and ask for a review. One year after a wedding, send an anniversary note. Add your Google review links in Preferences before turning this on.','Delivery page published','["Wait 14 days after the delivery page is published","Send the thank-you and review request","On the first wedding anniversary, send the anniversary note"]',0)`);
      await db.execute(`CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`);
      await db.execute(`CREATE TABLE IF NOT EXISTS client_feedback (
        id TEXT PRIMARY KEY,
        invoice_id TEXT NOT NULL UNIQUE,
        contact_id TEXT NOT NULL,
        deal_id TEXT,
        rating TEXT NOT NULL,
        comment TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`);
      await db.execute(`CREATE TABLE IF NOT EXISTS catalog_items (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        price_cents INTEGER NOT NULL,
        details TEXT NOT NULL DEFAULT '',
        active INTEGER NOT NULL DEFAULT 1
      )`);
      await db.execute(`CREATE TABLE IF NOT EXISTS estimates (
        id TEXT PRIMARY KEY,
        contact_id TEXT NOT NULL,
        deal_id TEXT,
        token TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'draft',
        total_cents INTEGER NOT NULL DEFAULT 0,
        sent_at TEXT,
        accepted_at TEXT,
        created_at TEXT NOT NULL
      )`);
      const estimateColumns = await db.execute("PRAGMA table_info(estimates)");
      if (!estimateColumns.rows.some((column) => column.name === "pricing_json")) {
        try {
          await db.execute("ALTER TABLE estimates ADD COLUMN pricing_json TEXT");
        } catch (error) {
          if (!(error instanceof Error) || !error.message.includes("duplicate column name")) throw error;
        }
      }
      await db.execute(`CREATE TABLE IF NOT EXISTS estimate_lines (
        id TEXT PRIMARY KEY,
        estimate_id TEXT NOT NULL,
        name TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1
      )`);
      const lineColumns = await db.execute("PRAGMA table_info(estimate_lines)");
      if (!lineColumns.rows.some((column) => column.name === "details")) {
        try {
          await db.execute("ALTER TABLE estimate_lines ADD COLUMN details TEXT NOT NULL DEFAULT ''");
        } catch (error) {
          if (!(error instanceof Error) || !error.message.includes("duplicate column name")) throw error;
        }
      }
      await db.execute(`CREATE TABLE IF NOT EXISTS stage_rules (
        key TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        when_label TEXT NOT NULL,
        target_stage TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1
      )`);
      const count = await db.execute("SELECT COUNT(*) AS c FROM pipelines");
      const existing = Number(count.rows[0]?.c ?? 0);
      if (existing === 0) {
        const { seedStudio } = await import("./seed");
        await seedStudio(process.env.STUDIO_STATIC_PREVIEW === "1" ||
          (process.env.NODE_ENV !== "production" && !process.env.VERCEL && !onCloudflare() && databaseUrl().startsWith("file:")));
      }
      const { backfillStudio } = await import("./backfill");
      await backfillStudio();
      const { DEFAULT_AVAILABILITY } = await import("./calendar");
      const previousHours = JSON.stringify({...DEFAULT_AVAILABILITY, dayStart: "10:00", dayEnd: "16:00"});
      await db.batch([
        {sql: "UPDATE settings SET value=? WHERE key='availability' AND value=? AND NOT EXISTS (SELECT 1 FROM settings WHERE key='booking-hours-v2')",
          args: [JSON.stringify(DEFAULT_AVAILABILITY), previousHours]},
        {sql: "INSERT OR IGNORE INTO settings(key,value) VALUES ('booking-hours-v2','applied')", args: []},
      ], "write");
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  await ready;
}

export type ContactRow = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  company: string;
  source: string;
  tags: string;
  custom_fields: string;
  created_at: string;
  updated_at: string;
};

export type DealRow = {
  id: string;
  contact_id: string;
  pipeline_id: string;
  stage_id: string;
  title: string;
  value_cents: number;
  package_name: string;
  package_details: string | null;
  deposit_cents: number | null;
  event_date: string;
  venue: string;
  booking_token: string;
  nurture_stopped: number;
  created_at: string;
  updated_at: string;
};

export type StageRow = {
  id: string;
  pipeline_id: string;
  name: string;
  position: number;
  kind: string;
};

export type PipelineRow = {
  id: string;
  name: string;
  kind: string;
  position: number;
};

export function contactName(contact: { first_name: string; last_name: string; email: string }) {
  const name = [contact.first_name, contact.last_name].filter(Boolean).join(" ").trim();
  return name || contact.email || "Unnamed contact";
}

export function parseTags(raw: string): string[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
}

export function parseFields(raw: string): Record<string, string> {
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, String(item ?? "")]));
  } catch {
    return {};
  }
}
