import Link from "next/link";
import { shortDate } from "@/lib/dates";
import { all } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ContractsPage() {
  const contracts = await all<{
    id: string;
    title: string;
    status: string;
    token: string;
    signed_at: string | null;
    contact_id: string;
    name: string;
    created_at: string;
  }>(
    `SELECT k.id, k.title, k.status, k.token, k.signed_at, k.contact_id, k.created_at,
            c.first_name || ' ' || c.last_name AS name
     FROM contracts k JOIN contacts c ON c.id = k.contact_id
     ORDER BY k.created_at DESC`,
  );
  const contacts = await all<{ id: string; name: string; deal_id: string | null }>(
    `SELECT c.id, c.first_name || ' ' || c.last_name AS name,
            (SELECT id FROM deals WHERE contact_id = c.id ORDER BY updated_at DESC LIMIT 1) AS deal_id
     FROM contacts c ORDER BY c.first_name`,
  );
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-3xl">Contracts</h1>
          <p className="text-sm text-muted-foreground">Draft, sent, viewed, and signed. Sending uses the wedding agreement template.</p>
        </div>
        <Link href="/admin/automations/templates#contracts" className="text-sm underline">Edit template</Link>
      </div>
      <CreateContract contacts={contacts} />
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Client</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Signed</th>
              <th className="px-3 py-2">Link</th>
            </tr>
          </thead>
          <tbody>
            {contracts.map((contract) => (
              <tr key={contract.id} className="record-row border-t">
                <td className="px-3 py-2">
                  <Link className="record-contact font-medium hover:underline" href={`/admin/contacts/${contract.contact_id}`}>{contract.name}</Link>
                  <div className="text-xs text-muted-foreground">{contract.title}</div>
                </td>
                <td className="px-3 py-2 capitalize">{contract.status}</td>
                <td className="px-3 py-2">{contract.signed_at ? shortDate(contract.signed_at) : "—"}</td>
                <td className="px-3 py-2"><a className="record-open underline" href={`/admin/contracts/${contract.token}`} aria-label={`View contract for ${contract.name}`}>View contract</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CreateContract({ contacts }: { contacts: { id: string; name: string; deal_id: string | null }[] }) {
  return (
    <form
      className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-end"
      action={async (formData) => {
        "use server";
        const { sendContract } = await import("@/lib/flows");
        const { redirect } = await import("next/navigation");
        const dealId = String(formData.get("dealId") || "");
        if (dealId) await sendContract(dealId);
        redirect("/admin/contracts");
      }}
    >
      <label className="flex flex-1 flex-col gap-1 text-sm">
        Create from template
        <select name="dealId" className="h-10 rounded-md border bg-background px-2" required>
          <option value="">Choose a contact</option>
          {contacts.filter((contact) => contact.deal_id).map((contact) => (
            <option key={contact.id} value={contact.deal_id!}>{contact.name}</option>
          ))}
        </select>
      </label>
      <button className="h-10 rounded-md bg-primary px-4 text-sm text-primary-foreground">Send agreement</button>
    </form>
  );
}
