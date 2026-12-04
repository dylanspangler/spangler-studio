import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QuestionnaireForm } from "@/components/questionnaire-form";
import { questionnaireFields } from "@/lib/content";
import { get, parseFields } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Wedding day questionnaire" } };

export default async function QuestionnairePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await get<{ answers: string; submitted_at: string | null; contact_id: string }>(
    "SELECT * FROM questionnaires WHERE token = ?",
    [token],
  );
  if (!row) notFound();
  const contact = await get<{ first_name: string; last_name: string }>("SELECT first_name, last_name FROM contacts WHERE id = ?", [row.contact_id]);
  const stored = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'questionnaire_fields'");
  let fields = questionnaireFields;
  if (stored?.value) {
    try {
      fields = JSON.parse(stored.value) as typeof questionnaireFields;
    } catch {
      fields = questionnaireFields;
    }
  }
  return (
    <div className="min-h-screen bg-[#f6f4f1]">
      <div className="mx-auto max-w-2xl px-4 py-12">
        <p className="text-[11px] tracking-[0.22em] uppercase text-[#0c5270]">DS Wedding Films</p>
        <h1 className="mt-3 font-serif text-4xl">Wedding day questionnaire</h1>
        <p className="mt-3 text-neutral-700">
          {contact ? `${contact.first_name} ${contact.last_name}` : "Your day"}. The answers stay on your contact in the studio.
        </p>
        <div className="mt-8">
          <QuestionnaireForm token={token} initial={parseFields(row.answers)} submitted={Boolean(row.submitted_at)} fields={fields} />
        </div>
      </div>
    </div>
  );
}
