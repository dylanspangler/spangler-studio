"use client";

import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";

type Rating = "good" | "bad";

/** Asked once the deposit is paid: has booking been good or not? "Not great" opens a box to say what went wrong. */
export function ExperienceCheck({ token, initial, wedding = true, preview = false }: { token: string; initial?: { rating: Rating; comment: string } | null; wedding?: boolean; preview?: boolean }) {
  const [rating, setRating] = useState<Rating | null>(initial?.rating ?? null);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved">(initial ? "saved" : "idle");
  const [error, setError] = useState("");

  async function save(next: Rating, text = "") {
    setRating(next);
    setError("");
    setState("saving");
    try {
      if (!preview) {
        const response = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, rating: next, comment: text }) });
        const data = (await response.json()) as { error?: string };
        if (!response.ok) throw new Error(data.error || "Could not save that.");
      }
      setState("saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that.");
      setState("idle");
    }
  }

  const choice = (value: Rating, label: string, Icon: typeof ThumbsUp) => (
    <button type="button" aria-pressed={rating === value} disabled={state === "saving"}
      onClick={() => (value === "good" ? save("good") : (setRating("bad"), setState("idle")))}
      className={`inline-flex flex-1 items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold transition-colors ${rating === value ? "border-[#0c5270] bg-[#0c5270] text-white" : "border-neutral-300 bg-white text-neutral-900 hover:border-[#0c5270]"}`}>
      <Icon size={18} aria-hidden /> {label}
    </button>
  );

  return (
    <section aria-labelledby="experience-title" className="border border-neutral-200 bg-white p-6">
      <h2 id="experience-title" className="font-serif text-2xl">How has booking been so far?</h2>
      <p className="mt-1 text-sm text-neutral-700">One tap. It helps me make this easier for the next {wedding ? "couple" : "client"}.</p>
      <div className="mt-4 flex gap-3">
        {choice("good", "Good", ThumbsUp)}
        {choice("bad", "Not great", ThumbsDown)}
      </div>
      {rating === "bad" && state !== "saved" ? (
        <form className="mt-4 flex flex-col gap-2" onSubmit={(event) => { event.preventDefault(); save("bad", comment); }}>
          <label htmlFor="experience-comment" className="text-sm font-medium">What went wrong or was frustrating?</label>
          <textarea id="experience-comment" rows={4} maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)}
            className="border border-neutral-300 p-3 text-base" placeholder="Anything that was confusing, slow or annoying" />
          <button type="submit" disabled={state === "saving"} className="self-start bg-[#0c5270] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
            {state === "saving" ? "Sending…" : "Send to Dylan"}
          </button>
        </form>
      ) : null}
      <p role="status" aria-live="polite" className="mt-3 text-sm">
        {state === "saved" && rating === "good" ? <span className="text-[#166534]">Thank you, that means a lot.</span> : null}
        {state === "saved" && rating === "bad" ? <span className="text-neutral-800">Thank you for telling me. I read every one of these and will make it right.</span> : null}
        {error ? <span className="text-red-700">{error}</span> : null}
      </p>
    </section>
  );
}
