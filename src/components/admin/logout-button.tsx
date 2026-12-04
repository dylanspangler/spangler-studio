"use client";

import { useRouter } from "next/navigation";

export function LogoutButton({ className = "rounded-md px-3 py-2 text-sm hover:bg-muted" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await fetch("/api/admin/logout", { method: "POST" });
        router.push("/admin/login");
        router.refresh();
      }}
    >
      Log out
    </button>
  );
}
