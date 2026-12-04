"use client";

import Link from "next/link";
import { useState } from "react";

export function ContactReach({
  contactId,
  email,
  phone,
}: {
  contactId: string;
  email: string;
  phone: string;
}) {
  const [open, setOpen] = useState(false);
  const dial = phone.replace(/[^\d+]/g, "");
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {email ? (
        <Link className="underline" href={`/admin/conversations?c=${contactId}`}>{email}</Link>
      ) : null}
      {phone ? (
        <span className="relative">
          <button type="button" className="underline" onClick={() => setOpen((value) => !value)}>{phone}</button>
          {open ? (
            <span className="absolute left-0 z-10 mt-1 flex min-w-28 flex-col rounded-md border bg-card p-1 shadow-sm">
              <a className="rounded px-3 py-2 hover:bg-muted" href={`tel:${dial}`}>Call</a>
              <a className="rounded px-3 py-2 hover:bg-muted" href={`sms:${dial}`}>Text</a>
            </span>
          ) : null}
        </span>
      ) : null}
    </p>
  );
}
