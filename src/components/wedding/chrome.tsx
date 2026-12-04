"use client";

import Link from "next/link";
import { useState } from "react";
import { studio, weddingNav } from "@/lib/content";

export function WeddingHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/92 text-white backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
        <Link href="/" className="font-serif text-xl tracking-wide">
          DS Wedding Films
        </Link>
        <nav className="hidden items-center gap-6 text-[11px] tracking-[0.2em] uppercase md:flex">
          {weddingNav.map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-[#8ec6d6]">
              {item.label}
            </Link>
          ))}
          <Link href="/inquire" className="bg-[#0c5270] px-4 py-2 tracking-[0.16em] text-white">
            Book now
          </Link>
        </nav>
        <button
          type="button"
          className="border border-white/30 px-3 py-2 text-[11px] tracking-[0.16em] uppercase md:hidden"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open ? (
        <nav className="flex flex-col gap-3 px-4 pb-5 text-sm tracking-[0.16em] uppercase md:hidden">
          {weddingNav.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </Link>
          ))}
          <Link href="/inquire" className="bg-[#0c5270] px-4 py-3 text-center" onClick={() => setOpen(false)}>
            Book now
          </Link>
        </nav>
      ) : null}
    </header>
  );
}

export function WeddingFooter() {
  return (
    <footer className="bg-black text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-serif text-2xl">Follow us</p>
          <div className="flex gap-4 text-sm">
            <a href={studio.instagram} className="underline-offset-4 hover:underline">Instagram</a>
            <a href={studio.facebook} className="underline-offset-4 hover:underline">Facebook</a>
          </div>
        </div>
        <div className="flex flex-col gap-2 text-sm text-white/70">
          <Link href="/media" className="hover:text-white">Spangler Media — photo, drone, and commercial work</Link>
          <p>All content Copyright © {new Date().getFullYear()} DS Wedding Films</p>
        </div>
      </div>
    </footer>
  );
}
