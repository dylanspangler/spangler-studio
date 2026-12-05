"use client";

import { useState } from "react";
import { clientDate } from "@/lib/dates";

export type Referral = { name: string; website: string; discount: string };
export type DateCheck = { date: string; status: "checking" | "available" | "booked" | "unchecked"; referrals?: Referral[] };

/** Asks the studio whether one wedding date is open. Only "available" or "booked" comes back. */
export function useDateCheck() {
  const [dateCheck, setDateCheck] = useState<DateCheck | null>(null);
  async function checkDate(date: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { setDateCheck(null); return; }
    setDateCheck({ date, status: "checking" });
    try {
      const response = await fetch(`/api/wedding-date?date=${date}`, { cache: "no-store" });
      const data = (await response.json()) as { status?: DateCheck["status"]; referrals?: Referral[] };
      setDateCheck(current => current?.date === date ? { date, status: data.status ?? "unchecked", referrals: data.referrals } : current);
    } catch {
      setDateCheck(current => current?.date === date ? { date, status: "unchecked" } : current);
    }
  }
  return { dateCheck, setDateCheck, checkDate, booked: dateCheck?.status === "booked" };
}

export function DateStatusLine({ check }: { check: DateCheck | null }) {
  return (
    <span id="date-status" aria-live="polite" className="block text-sm font-normal">
      {check?.status === "checking" ? <span className="text-neutral-600">Checking my calendar…</span> : null}
      {check?.status === "available" ? <span className="font-medium text-[#166534]">Good news: {clientDate(check.date)} is open.</span> : null}
    </span>
  );
}

export function BookedDate({ check }: { check: DateCheck }) {
  const referrals = check.referrals ?? [];
  return (
    <div role="status" className="border border-[#0c5270]/30 bg-[#f1f7fa] p-4 text-sm leading-relaxed text-neutral-800">
      <p className="font-semibold text-[#0c5270]">I&apos;m already booked on {clientDate(check.date)}.</p>
      {referrals.length ? (
        <>
          <p className="mt-1">I&apos;d love for your day to still be in great hands. These videographers are friends of mine. Tell them Dylan Spangler sent you to get the discount.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {referrals.map((item) => (
              <li key={item.name} className="bg-white p-3">
                <p className="font-semibold">{item.name}</p>
                {item.discount ? <p>{item.discount} off when you mention Dylan Spangler</p> : <p>Mention Dylan Spangler when you reach out</p>}
                {item.website ? <a href={item.website} target="_blank" rel="noopener noreferrer" className="text-[#0c5270] underline">Visit their website</a> : null}
              </li>
            ))}
          </ul>
        </>
      ) : <p className="mt-1">If your date is flexible, choose another one above.</p>}
    </div>
  );
}

