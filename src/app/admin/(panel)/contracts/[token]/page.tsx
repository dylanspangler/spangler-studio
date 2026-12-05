import Link from "next/link";
import { redirect } from "next/navigation";
import { ContractDocument } from "@/components/contract-document";
import { isAdmin } from "@/lib/auth";

export default async function ContractPreview({ params }: { params: Promise<{ token: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { token } = await params;
  return (
    <div className="space-y-4">
      <Link href="/admin/contracts" className="text-sm underline">Back to contracts</Link>
      <div className="client-preview"><ContractDocument token={token} preview /></div>
    </div>
  );
}
