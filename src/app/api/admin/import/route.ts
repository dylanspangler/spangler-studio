import { NextResponse } from "next/server";
import { mapCsvRow, parseCsv } from "@/lib/csv";
import { importContacts } from "@/lib/flows";

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a CSV file." }, { status: 400 });
  if (file.size > 5_000_000) return NextResponse.json({ error: "CSV must be under 5 MB." }, { status: 400 });
  const text = await file.text();
  const mapped = parseCsv(text).map(mapCsvRow).filter((row): row is NonNullable<typeof row> => Boolean(row));
  if (!mapped.length) return NextResponse.json({ error: "No contacts found in that file." }, { status: 400 });
  const result = await importContacts(mapped);
  return NextResponse.json({ ok: true, rows: mapped.length, ...result });
}
