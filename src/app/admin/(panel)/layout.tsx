import { redirect } from "next/navigation";
import { AdminNav, StudioTopbar } from "@/components/admin/admin-nav";
import { isAdmin, usingDefaultPassword } from "@/lib/auth";
import { processDueAutomations } from "@/lib/flows";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) redirect("/admin/login");
  await processDueAutomations().catch(() => null);
  return (
    <div className="studio-shell min-h-screen md:flex">
      <AdminNav />
      <div className="min-w-0 flex-1">
        <StudioTopbar />
        {usingDefaultPassword() ? (
          <p className="bg-primary px-4 py-2 text-center text-sm text-primary-foreground">
            Set ADMIN_PASSWORD before this studio is on the public internet.
          </p>
        ) : null}
        <main className="mx-auto max-w-7xl px-4 py-5 md:px-6 md:py-6">{children}</main>
      </div>
    </div>
  );
}
