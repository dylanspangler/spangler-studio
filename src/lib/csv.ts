export type CsvRow = Record<string, string>;

export function parseCsv(text: string): CsvRow[] {
  const input = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    const next = input[i + 1];
    if (inQuotes) {
      if (char === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const filtered = rows.filter((cells) => cells.some((value) => value.trim()));
  if (!filtered.length) return [];
  const headers = filtered[0].map((header) => header.trim());
  return filtered.slice(1).map((cells) => {
    const record: CsvRow = {};
    headers.forEach((header, index) => {
      if (!header) return;
      record[header] = (cells[index] ?? "").trim();
    });
    return record;
  });
}

const HEADER_ALIASES: Record<string, string> = {
  "first name": "first_name",
  firstname: "first_name",
  "last name": "last_name",
  lastname: "last_name",
  name: "full_name",
  "contact name": "full_name",
  "full name": "full_name",
  email: "email",
  "email address": "email",
  phone: "phone",
  "phone number": "phone",
  mobile: "phone",
  "business name": "company",
  "company name": "company",
  company: "company",
  source: "source",
  tags: "tags",
  tag: "tags",
};

export type ImportedContact = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  source: string;
  tags: string[];
  customFields: Record<string, string>;
};

export function mapCsvRow(row: CsvRow): ImportedContact | null {
  const known: Record<string, string> = {};
  const custom: Record<string, string> = {};
  for (const [header, value] of Object.entries(row)) {
    if (!value) continue;
    const alias = HEADER_ALIASES[header.trim().toLowerCase()];
    if (alias) known[alias] = value;
    else custom[header.trim()] = value;
  }
  let firstName = known.first_name ?? "";
  let lastName = known.last_name ?? "";
  if (!firstName && known.full_name) {
    const parts = known.full_name.split(/\s+/);
    firstName = parts.shift() ?? "";
    lastName = parts.join(" ");
  }
  const email = (known.email ?? "").toLowerCase();
  const phone = known.phone ?? "";
  if (!email && !phone && !firstName && !lastName) return null;
  const tags = (known.tags ?? "")
    .split(/[,;|]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
  return {
    firstName,
    lastName,
    email,
    phone,
    company: known.company ?? "",
    source: known.source ?? "csv-import",
    tags,
    customFields: custom,
  };
}
