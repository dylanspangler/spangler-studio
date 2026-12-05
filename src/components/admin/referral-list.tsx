"use client";
// Rows of referral videographers for booked wedding dates. Add as many as you like (up to the cap),
// remove one, and tick which ones couples see. Each row posts as ref_<n>_name / _website / _discount / _show.
import { useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

type Row = { key: number; name: string; website: string; discount: string; show: boolean };

export function ReferralList({ initial, max }: { initial: { name: string; website: string; discount: string; show: boolean }[]; max: number }) {
  const next = useRef(initial.length + 1);
  const [rows, setRows] = useState<Row[]>(() =>
    (initial.length ? initial : [{ name: "", website: "", discount: "", show: true }]).map((item, index) => ({ ...item, key: index })),
  );
  const add = () => setRows(current => [...current, { key: next.current++, name: "", website: "", discount: "", show: true }]);
  const remove = (key: number) => setRows(current => current.filter(row => row.key !== key));
  const input = "h-10 rounded-md border px-2";
  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name="refRows" value={rows.map(row => row.key).join(",")} />
      {rows.map((row, index) => (
        <fieldset key={row.key} className="grid min-w-0 gap-3 rounded-lg border p-3 sm:grid-cols-2">
          <legend className="px-1 text-sm font-medium">Referral {index + 1}</legend>
          <label className="flex flex-col gap-1 text-sm">Videographer<input name={`ref_${row.key}_name`} defaultValue={row.name} placeholder="Business name" className={input} /></label>
          <label className="flex flex-col gap-1 text-sm">Website<input name={`ref_${row.key}_website`} defaultValue={row.website} placeholder="theirsite.com" className={input} /></label>
          <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
            <label className="flex min-w-[9rem] flex-1 flex-col gap-1 text-sm">Discount<input name={`ref_${row.key}_discount`} defaultValue={row.discount} placeholder="10% or $250" className={input} /></label>
            <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" name={`ref_${row.key}_show`} defaultChecked={row.show} className="size-4" />Show to couples</label>
            <button type="button" onClick={() => remove(row.key)} className="inline-flex size-10 items-center justify-center rounded-md border text-muted-foreground hover:text-[var(--studio-error,#b42318)]" aria-label={`Remove referral ${index + 1}`}>
              <Trash2 size={16} aria-hidden />
            </button>
          </div>
        </fieldset>
      ))}
      {rows.length < max ? (
        <button type="button" onClick={add} className="inline-flex h-10 w-fit items-center gap-2 rounded-md border px-3 text-sm font-medium">
          <Plus size={16} aria-hidden /> Add referral
        </button>
      ) : <p className="text-sm text-muted-foreground">That&apos;s the most you can save ({max}). Remove one to add another.</p>}
    </div>
  );
}
