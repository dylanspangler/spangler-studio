import { PackageEditor } from "@/components/admin/package-editor";
import { all } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PackagesPage() {
  const items = await all<{ id: string; name: string; kind: string; price_cents: number; details: string; active: number }>(
    "SELECT * FROM catalog_items ORDER BY kind, price_cents",
  );
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <div className="rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-100 to-white px-5 py-6 sm:px-7">
        <h1 className="font-heading text-3xl">Packages</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage the catalog you use for estimates and detailed invoices.
        </p>
      </div>
      <PackageEditor items={items} />
    </div>
  );
}
