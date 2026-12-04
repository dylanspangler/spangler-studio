import Link from "next/link";
import { TemplateEditor } from "@/components/admin/template-editor";
import { questionnaireFields } from "@/lib/content";
import { all, get } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const templates = await all<{ key: string; name: string; subject: string; body: string; category: string | null }>(
    "SELECT key, name, subject, body, category FROM email_templates ORDER BY name",
  );
  const lead = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'questionnaire_lead_days'");
  const reminder = await get<{ value: string }>("SELECT value FROM settings WHERE key = 'questionnaire_reminder_days'");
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
    <div className="mx-auto flex max-w-[860px] flex-col gap-4">
      <Link href="/admin/automations" className="text-sm font-medium text-[#195575] underline">Back to automations</Link>
      <h1 className="font-heading text-3xl">Templates</h1>
      <TemplateEditor
        templates={templates.map((item) => ({ ...item, category: item.category || "email" }))}
        preview={process.env.STUDIO_STATIC_PREVIEW === "1"}
        fields={fields}
        leadDays={Number(lead?.value ?? 30)}
        reminderDays={Number(reminder?.value ?? 7)}
      />
    </div>
  );
}
