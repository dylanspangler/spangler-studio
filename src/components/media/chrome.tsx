"use client";

import Link from "next/link";
import { useState } from "react";
import { mediaNav, studio } from "@/lib/content";

export function MediaHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-black/10 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/media" className="font-display text-sm tracking-[0.28em] uppercase">
          Spangler Media
        </Link>
        <nav className="hidden items-center gap-5 text-[11px] tracking-[0.14em] uppercase lg:flex">
          {mediaNav.map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-[#0c5270]">{item.label}</Link>
          ))}
          <Link href="/media/contact" className="bg-black px-3 py-2 text-white">Book now</Link>
        </nav>
        <button type="button" className="text-xs tracking-[0.16em] uppercase lg:hidden" onClick={() => setOpen((v) => !v)}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open ? (
        <nav className="flex flex-col gap-3 px-4 pb-4 text-sm uppercase lg:hidden">
          {mediaNav.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>{item.label}</Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}

export function MediaFooter() {
  return (
    <footer className="bg-black text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-white/50">Get in touch</p>
          <a className="mt-3 block" href={`mailto:${studio.email}`}>{studio.email}</a>
          <a className="mt-1 block" href="tel:+19083355900">{studio.phone}</a>
        </div>
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-white/50">Responding hours</p>
          <p className="mt-3">{studio.hours}</p>
        </div>
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-white/50">Location</p>
          <p className="mt-3">{studio.location}</p>
        </div>
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-white/50">Also</p>
          <Link href="/" className="mt-3 block hover:underline">DS Wedding Films</Link>
          <p className="mt-6 text-sm text-white/60">© {new Date().getFullYear()} Spangler Media LLC</p>
        </div>
      </div>
    </footer>
  );
}
