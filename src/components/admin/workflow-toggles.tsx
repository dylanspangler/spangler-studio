"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function WorkflowSwitch({
  workflowKey,
  enabled,
  action = "toggle-workflow",
}: {
  workflowKey: string;
  enabled: boolean;
  action?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={enabled}
      onClick={async () => {
        setPending(true);
        await fetch("/api/admin/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, key: workflowKey, enabled: !enabled }),
        });
        setPending(false);
        router.refresh();
      }}
      className={`rounded-full px-3 py-1 text-sm ${enabled ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
    >
      {enabled ? "On" : "Off"}
    </button>
  );
}
