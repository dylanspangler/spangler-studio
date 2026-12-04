import Link from "next/link";
import { shortDateTime } from "@/lib/dates";
import { LeadPages } from "@/components/admin/lead-pages";
import { WorkflowSwitch } from "@/components/admin/workflow-toggles";
import { all } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AutomationsPage() {
  const workflows = await all<{
    key: string;
    name: string;
    description: string;
    trigger_label: string;
    steps: string;
    enabled: number;
  }>("SELECT * FROM workflows ORDER BY name");
  const rules = await all<{ key: string; name: string; when_label: string; target_stage: string; enabled: number }>(
    "SELECT * FROM stage_rules ORDER BY name",
  );
  const runs = await all<{ id: string; workflow: string; step: string; status: string; detail: string; run_at: string }>(
    "SELECT id, workflow, step, status, detail, run_at FROM automation_jobs ORDER BY created_at DESC LIMIT 25",
  );
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-3xl">Automations</h1>
        <p className="text-sm text-muted-foreground">Manage lead follow-ups, call reminders, and payment reminders. Email remains a dry run until Resend is configured.</p>
      </div>
      <Link href="/admin/automations/templates" className="w-fit rounded-lg border bg-card px-4 py-2 text-sm font-semibold text-[#195575] hover:bg-sky-50">Manage templates</Link>
      <LeadPages />
      <details className="studio-panel"><summary>Internal follow-up rules</summary><ul className="mt-3 list-disc space-y-2 pl-5 text-sm"><li>New inquiry: queue a reply due in 24 hours.</li><li>Sent estimate: queue a check-in due three days after sending.</li><li>Unsigned contract: flag it after three days if it’s still pending.</li><li>Unanswered questionnaire: flag it after your questionnaire reminder interval, before the wedding.</li><li>Unpaid invoice: flag it when its due date passes.</li></ul><a className="mt-3 inline-block underline" href="/admin#follow-ups">Open dashboard queue</a></details>
      <div className="grid gap-3">
        {workflows.map((workflow) => {
          const steps = JSON.parse(workflow.steps) as string[];
          return (
            <article key={workflow.key} className="rounded-xl border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-medium">{workflow.name}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{workflow.description}</p>
                </div>
                <WorkflowSwitch workflowKey={workflow.key} enabled={Number(workflow.enabled) === 1} />
              </div>
              <p className="mt-3 text-xs tracking-[0.14em] uppercase text-muted-foreground">Trigger · {workflow.trigger_label}</p>
              <ol className="mt-2 list-decimal pl-5 text-sm">
                {steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
            </article>
          );
        })}
      </div>
      <section>
        <h2 className="font-medium">Stage moves</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          These six were published in VidLead with no enrollments, and the step text was not in the export. Each one is the move its name describes. Wedding Ended only tags a deal whose date has passed after it is signed or the deposit is paid. It does not pull an open inquiry into Delivered.
        </p>
        <div className="mt-3 grid gap-3">
          {rules.map((rule) => (
            <article key={rule.key} className="flex items-start justify-between gap-3 rounded-xl border bg-card p-4">
              <div>
                <h3 className="font-medium">{rule.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">When {rule.when_label.toLowerCase()}, move the deal to {rule.target_stage}.</p>
              </div>
              <WorkflowSwitch workflowKey={rule.key} enabled={Number(rule.enabled) === 1} action="toggle-stage-rule" />
            </article>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-2 font-medium">Recent runs</h2>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2">When</th>
                <th className="px-3 py-2">Workflow</th>
                <th className="px-3 py-2">Step</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Detail</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id} className="border-t">
                  <td className="px-3 py-2 whitespace-nowrap">{shortDateTime(run.run_at)}</td>
                  <td className="px-3 py-2">{run.workflow}</td>
                  <td className="px-3 py-2">{run.step}</td>
                  <td className="px-3 py-2">{run.status}</td>
                  <td className="px-3 py-2">{run.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
