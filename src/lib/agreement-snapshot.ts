import { contactName, type ContactRow, type DealRow } from "./db";
import { depositCents } from "./money";

export function agreementSnapshot(contact: ContactRow, deal: DealRow, packageDetails: string) {
  return {
    termsVersion: 2,
    clientName: contactName(contact),
    clientEmail: contact.email,
    clientPhone: contact.phone,
    eventDate: deal.event_date,
    venue: deal.venue,
    packageName: deal.package_name,
    packageDetails,
    total: deal.value_cents,
    deposit: deal.deposit_cents ?? depositCents(deal.value_cents),
  };
}

export type AgreementSnapshot = ReturnType<typeof agreementSnapshot>;
