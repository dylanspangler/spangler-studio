"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function RunAutomations() {
  const router = useRouter();
  const [message, setMessage] = useState("");

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        onClick={async () => {
          const response = await fetch("/api/admin/action", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "run-automations" }),
          });
          const data = (await response.json()) as { ran?: number; error?: string };
          setMessage(response.ok ? `Ran ${data.ran ?? 0} due jobs.` : data.error || "Could not run.");
          router.refresh();
        }}
      >
        Run due automations
      </Button>
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </div>
  );
}
