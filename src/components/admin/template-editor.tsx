"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { ClientAgreement } from "@/components/client-agreement";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type Template = { key: string; name: string; subject: string; body: string; category: string };
type QuestionField = { key: string; label: string; type: "text" | "textarea"; hint?: string };
type TemplateFields = Pick<Template, "name" | "subject" | "body">;
const mergeFields = {
  "First name": "first_name", "Last name": "last_name", Email: "email", Phone: "phone",
  "Wedding date": "wedding_date", Venue: "venue", Package: "package_name",
  Total: "total", Deposit: "deposit", Balance: "balance", "Consultation link": "booking_url",
  "Questionnaire link": "questionnaire_url", "Gallery link": "delivery_url",
};

const previewKey = "studio-preview-templates-v1";

function TemplateRow({ name, note, children }: { name: string; note?: string; children: ReactNode }) {
  return <details className="group border-b last:border-b-0">
    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm hover:bg-sky-50 [&::-webkit-details-marker]:hidden">
      <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
      {note && <span className="hidden max-w-[45%] truncate text-muted-foreground sm:inline">{note}</span>}
      <ChevronDown size={16} className="shrink-0 text-[#195575] transition-transform group-open:rotate-180" aria-hidden />
    </summary>
    <div className="border-t bg-slate-50/70 p-4">{children}</div>
  </details>;
}

export function TemplateEditor({ templates, fields, leadDays, reminderDays, preview }: {
  templates: Template[];
  fields: QuestionField[];
  leadDays: number;
  reminderDays: number;
  preview: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState("email");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [samples, setSamples] = useState<Template[] | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const list = samples ?? templates;

  useEffect(() => {
    if (window.location.hash === "#contracts") setTab("contract");
    if (preview) {
      const saved = sessionStorage.getItem(previewKey);
      if (saved) setSamples(JSON.parse(saved));
    }
  }, [preview]);

  async function save(body: Record<string, unknown>, sampleList?: Template[]) {
    setPending(true);
    setMessage("");
    try {
      if (preview && sampleList) {
        sessionStorage.setItem(previewKey, JSON.stringify(sampleList));
        setSamples(sampleList);
        setMessage("Saved to this preview tab.");
        return true;
      }
      if (preview) {
        setMessage("Questionnaire settings can be saved in the connected CRM.");
        return false;
      }
      const response = await fetch("/api/admin/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not save.");
      setMessage("Saved.");
      router.refresh();
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save.");
      return false;
    } finally {
      setPending(false);
    }
  }

  function readFields(form: HTMLFormElement): TemplateFields {
    const data = new FormData(form);
    return {
      name: String(data.get("name") ?? "").trim(),
      subject: String(data.get("subject") ?? "").trim(),
      body: String(data.get("body") ?? "").trim(),
    };
  }

  function templateFields(template?: Template) {
    return <>
      <label className="grid gap-1 text-sm">Template name <span className="sr-only">(optional)</span><Input name="name" defaultValue={template?.name} placeholder="Optional" /></label>
      <label className="grid gap-1 text-sm">Subject <span className="sr-only">(optional)</span><Input name="subject" onFocus={event => { if (event.target.form) event.target.form.dataset.insertField = "subject"; }} defaultValue={template?.subject} placeholder="Optional" /></label>
      <label className="grid gap-1 text-sm sm:col-span-2">Body<Textarea name="body" onFocus={event => { if (event.target.form) event.target.form.dataset.insertField = "body"; }} defaultValue={template?.body} rows={template ? 8 : 5} required /></label>
      <label className="grid gap-1 text-sm sm:col-span-2">Insert client or project field
        <select className="w-fit max-w-full rounded-md border bg-background px-2 py-1" defaultValue="" onChange={event => {
          const select = event.currentTarget;
          const form = select.form;
          const target = form?.elements.namedItem(form.dataset.insertField || "body");
          if (!select.value || !(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
          target.setRangeText(`{{${select.value}}}`, target.selectionStart ?? target.value.length, target.selectionEnd ?? target.value.length, "end");
          select.value = "";
          target.focus();
        }}>
          <option value="">Choose a field</option>
          {Object.entries(mergeFields).map(([label, key]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
    </>;
  }

  function renderList(category: "email" | "estimate") {
    const entries = list.filter(item => (item.category === "estimate") === (category === "estimate"));
    return (
      <div className="overflow-hidden rounded-xl border bg-card">
        {entries.length === 0 && <p className="px-4 py-3 text-sm text-muted-foreground">No saved templates.</p>}
        {entries.map(template => (
          <TemplateRow key={template.key} name={template.name} note={template.subject !== template.name ? template.subject : undefined}>
            <form data-preview-local="true" className="grid gap-3 sm:grid-cols-2" onSubmit={event => {
              event.preventDefault();
              const data = readFields(event.currentTarget);
              if (!data.body) return setMessage("Enter a template body.");
              void save({action:"save-template", key:template.key, ...data}, list.map(item => item.key === template.key ? {...item, ...data, name:data.name || "Untitled template"} : item));
            }}>
              {templateFields(template)}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit" disabled={pending}>Save template</Button>
                <Button type="button" variant="outline" disabled={pending} onClick={() => void save({action:"duplicate-template", key:template.key}, [
                  ...list, {...template, key:crypto.randomUUID(), name:template.name + " copy"},
                ])}>Duplicate</Button>
              </div>
            </form>
          </TemplateRow>
        ))}
      </div>
    );
  }

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="flex h-auto w-full flex-wrap justify-start bg-sky-100 p-1">
        <TabsTrigger value="email">Email</TabsTrigger>
        <TabsTrigger value="contract">Contract</TabsTrigger>
        <TabsTrigger value="questionnaire">Questionnaires</TabsTrigger>
        <TabsTrigger value="estimate">Estimate</TabsTrigger>
      </TabsList>
      {message && <p role="status" className="my-2 rounded-lg bg-sky-50 px-3 py-2 text-sm text-[#164565]">{message}</p>}
      <TabsContent value="email" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Email templates</h2>
          <Button type="button" aria-expanded={createOpen} onClick={() => setCreateOpen(!createOpen)}>{createOpen ? "Close editor" : "New email template"}</Button>
        </div>
        {createOpen && <form data-preview-local="true" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2" onSubmit={async event => {
          event.preventDefault();
          const data = readFields(event.currentTarget);
          if (!data.body) return setMessage("Enter a template body.");
          const saved = await save({action:"create-template", category:"email", ...data}, [
            ...list, {...data, key:crypto.randomUUID(), name:data.name || "Untitled template", category:"email"},
          ]);
          if (saved) setCreateOpen(false);
        }}>
          {templateFields()}

          <Button type="submit" className="w-fit" disabled={pending}>Create template</Button>
        </form>}
        {renderList("email")}
      </TabsContent>
      <TabsContent value="contract" className="space-y-3">
        <h2 className="font-semibold">Contract templates</h2>
        <div className="overflow-hidden rounded-xl border bg-card">
          <TemplateRow name="Wedding Client Agreement" note="Client service agreement"><ClientAgreement mode="template" /></TemplateRow>
        </div>
      </TabsContent>
      <TabsContent value="questionnaire" className="space-y-3">
        <h2 className="font-semibold">Questionnaire templates</h2>
        <div className="overflow-hidden rounded-xl border bg-card">
          <TemplateRow name="Wedding Day Questionnaire" note={`${fields.length} questions`}>
            <form data-preview-local="true" className="space-y-4" onSubmit={event => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void save({ action:"save-questionnaire-settings", leadDays:form.get("leadDays"), reminderDays:form.get("reminderDays"), fields:fields.map(field => ({
                ...field, label:String(form.get(`label-${field.key}`) ?? field.label), hint:String(form.get(`hint-${field.key}`) ?? field.hint ?? ""),
              })) });
            }}>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">Days before the wedding<Input name="leadDays" type="number" min={1} defaultValue={leadDays} /></label>
                <label className="grid gap-1 text-sm">Reminder days after sending<Input name="reminderDays" type="number" min={1} defaultValue={reminderDays} /></label>
              </div>
              {fields.map((field, index) => <div key={field.key} className="grid gap-2 sm:grid-cols-2">
                <Input name={`label-${field.key}`} aria-label={`Question ${index + 1}`} defaultValue={field.label} />
                <Input name={`hint-${field.key}`} aria-label={`Hint for question ${index + 1}`} defaultValue={field.hint ?? ""} placeholder="Hint" />
              </div>)}
              <Button type="submit" disabled={pending}>Save questionnaire</Button>
            </form>
          </TemplateRow>
        </div>
      </TabsContent>
      <TabsContent value="estimate" className="space-y-3">
        <h2 className="font-semibold">Estimate templates</h2>
        <p className="text-sm text-muted-foreground">Email templates that accompany the estimate link.</p>
        {renderList("estimate")}
      </TabsContent>
    </Tabs>
  );
}
