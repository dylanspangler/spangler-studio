import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { mapCsvRow, parseCsv } from "../src/lib/csv";
import { ensureDb } from "../src/lib/db";
import { importContacts } from "../src/lib/flows";

const file = process.argv[2] || process.env.IMPORT_CONTACTS_CSV;
if (!file) {
  console.error("Pass a CSV path, or set IMPORT_CONTACTS_CSV. Keep the VidLead export outside git.");
  process.exit(1);
}
const resolved = path.resolve(file);
const relative = path.relative(process.cwd(), resolved);
if (!relative.startsWith("..") && !path.isAbsolute(relative)) {
  try {
    execFileSync("git", ["check-ignore", "-q", "--", resolved]);
  } catch {
    console.error("Refusing to import a file inside the repo that git would track. Move it to imports/ or outside the project.");
    process.exit(1);
  }
}
await ensureDb();
const rows = parseCsv(readFileSync(resolved, "utf8")).map(mapCsvRow).filter((row) => row !== null);
const result = await importContacts(rows);
console.log(`Imported ${rows.length} rows. Created ${result.created}, updated ${result.updated}.`);
