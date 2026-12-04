"use client";

import { useEffect, useRef, useState } from "react";

/** The studio-blue check that draws itself; still for visitors who ask for reduced motion. */
export function AnimatedCheck({ size = 84, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`success-check mx-auto ${className}`} width={size} height={size} viewBox="0 0 84 84" aria-hidden="true">
      <circle className="success-ring" cx="42" cy="42" r="38" fill="none" stroke="#0c5270" strokeWidth="4" />
      <path className="success-tick" d="M26 43 L37 54 L59 31" fill="none" stroke="#0c5270" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type Next = { href: string; label: string; autoSeconds?: number };

/**
 * The confirmation a client sees the moment something goes through: an animated check in the studio blue,
 * what happened, and the next step. With autoSeconds it moves on by itself, and says so.
 */
export function SuccessMoment({
  title,
  message,
  detail,
  next,
  onClose,
  closeLabel = "Close",
}: {
  title: string;
  message: string;
  detail?: string;
  next?: Next;
  onClose?: () => void;
  closeLabel?: string;
}) {
  const action = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);
  const [left, setLeft] = useState(next?.autoSeconds ?? 0);

  useEffect(() => {
    action.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);

  useEffect(() => {
    if (!next?.autoSeconds) return;
    if (left <= 0) {
      window.location.assign(next.href);
      return;
    }
    const timer = window.setTimeout(() => setLeft(value => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left, next]);

  return (
    <div className="success-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0b2230]/55 p-5 backdrop-blur-sm print:hidden"
      role="dialog" aria-modal="true" aria-labelledby="success-title" aria-describedby="success-message">
      <div className="success-card w-full max-w-md bg-white px-7 pb-7 pt-9 text-center shadow-2xl">
        <AnimatedCheck />
        <h2 id="success-title" className="success-rise mt-5 font-serif text-3xl leading-tight text-[#0b2230]">{title}</h2>
        <p id="success-message" className="success-rise mt-3 text-[15px] leading-relaxed text-neutral-700" style={{ animationDelay: "0.55s" }}>{message}</p>
        {detail ? <p className="success-rise mt-3 text-sm font-medium text-[#0c5270]" style={{ animationDelay: "0.65s" }}>{detail}</p> : null}
        <div className="success-rise mt-7 flex flex-col gap-2" style={{ animationDelay: "0.75s" }}>
          {next ? (
            <a ref={el => { action.current = el; }} href={next.href}
              className="inline-flex min-h-12 items-center justify-center bg-[#0c5270] px-5 text-sm font-medium text-white transition hover:bg-[#0a4560] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0c5270]">
              {next.label}
            </a>
          ) : null}
          {next?.autoSeconds ? <p className="text-xs text-neutral-500" aria-live="polite">Continuing in {Math.max(left, 0)}…</p> : null}
          {onClose ? (
            <button ref={el => { if (!next) action.current = el; }} type="button" onClick={onClose}
              className={next ? "min-h-11 text-sm text-neutral-600 underline-offset-4 hover:underline"
                : "inline-flex min-h-12 items-center justify-center bg-[#0c5270] px-5 text-sm font-medium text-white hover:bg-[#0a4560]"}>
              {closeLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
