import type { AgreementSnapshot } from "@/lib/agreement-snapshot";
import { notFound } from "next/navigation";
import { BusinessAgreement } from "@/components/business-agreement";
import { ClientAgreement } from "@/components/client-agreement";
import { SignForm } from "@/components/sign-form";
import { packages } from "@/lib/content";
import { contactName, get, type ContactRow, type DealRow } from "@/lib/db";
import { markContractViewed } from "@/lib/flows";
import { depositCents, formatMoney } from "@/lib/money";

function longDate(value: string) {
  if (!value) return "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", dateStyle: "long" }).format(date);
}

export async function ContractDocument({ token, preview = false }: { token: string; preview?: boolean }) {
  const contract = await get<{
    contact_id: string;
    deal_id: string | null;
    status: string;
    signer_name: string | null;
    created_at: string;
    token: string;
    snapshot_json: string | null;
  }>("SELECT * FROM contracts WHERE token = ?", [token]);
  if (!contract) notFound();
  if (!preview) await markContractViewed(token);
  const contact = await get<ContactRow>("SELECT * FROM contacts WHERE id = ?", [contract.contact_id]);
  const deal = contract.deal_id ? await get<DealRow>("SELECT * FROM deals WHERE id = ?", [contract.deal_id]) : null;
  const pkg = packages.find((item) => item.name === deal?.package_name);
  const saved = contract.snapshot_json ? JSON.parse(contract.snapshot_json) as AgreementSnapshot : null;
  const total = saved?.total ?? deal?.value_cents ?? 0;
  const deposit = saved?.deposit ?? deal?.deposit_cents ?? depositCents(total);
  const pipeline = deal ? await get<{ kind: string }>("SELECT kind FROM pipelines WHERE id = ?", [deal.pipeline_id]) : null;
  const signatureSlot = preview || contract.status === "signed" ? null : <SignForm token={token} signed={false} embedded />;
  if (pipeline && pipeline.kind !== "wedding") {
    return (
      <div className="min-h-screen bg-neutral-200 py-8 print:bg-white print:py-0">
        <BusinessAgreement
          enteredOn={longDate(contract.created_at)}
          eventDate={longDate(saved?.eventDate ?? deal?.event_date ?? "")}
          venue={saved?.venue ?? deal?.venue ?? ""}
          clientName={saved?.clientName ?? (contact ? contactName(contact) : "")}
          clientEmail={saved?.clientEmail ?? contact?.email ?? ""}
          clientPhone={saved?.clientPhone ?? contact?.phone ?? ""}
          company={contact?.company ?? ""}
          total={total ? formatMoney(total) : ""}
          deposit={total ? formatMoney(deposit) : ""}
          finalPayment={total ? formatMoney(total - deposit) : ""}
          packageName={saved?.packageName ?? deal?.package_name ?? ""}
          packageDetails={saved?.packageDetails ?? deal?.package_details ?? ""}
          clientSignature={contract.status === "signed" ? contract.signer_name : null}
          signatureSlot={signatureSlot}
        />
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-neutral-200 py-8 print:bg-white print:py-0">
      <ClientAgreement
        mode="document"
        termsVersion={saved?.termsVersion ?? 1}
        enteredOn={longDate(contract.created_at)}
        eventDate={longDate(saved?.eventDate ?? deal?.event_date ?? "")}
        venue={saved?.venue ?? deal?.venue ?? ""}
        clientName={saved?.clientName ?? (contact ? contactName(contact) : "")}
        clientEmail={saved?.clientEmail ?? contact?.email ?? ""}
        clientPhone={saved?.clientPhone ?? contact?.phone ?? ""}
        total={total ? formatMoney(total) : ""}
        deposit={total ? formatMoney(deposit) : ""}
        finalPayment={total ? formatMoney(total - deposit) : ""}
        packageName={saved?.packageName ?? deal?.package_name ?? ""}
        packageDetails={saved?.packageDetails ?? (deal?.package_details || (pkg ? pkg.items.join(", ") : ""))}
        clientSignature={contract.status === "signed" ? contract.signer_name : null}
        signatureSlot={signatureSlot}
      />
    </div>
  );
}
