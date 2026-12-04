import type { Metadata } from "next";
import { ContractDocument } from "@/components/contract-document";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: { absolute: "Client Service Agreement" } };

export default async function SignPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ContractDocument token={token} />;
}
