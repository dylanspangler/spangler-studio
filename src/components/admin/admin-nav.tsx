"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarIcon,
  FileSignatureIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  LayoutTemplateIcon,
  MessageSquareIcon,
  PackageIcon,
  ReceiptIcon,
  SettingsIcon,
  PlugIcon,
  UsersIcon,
  WorkflowIcon,
  ClapperboardIcon,
  KanbanIcon,
  MenuIcon,
  SearchIcon,
} from "lucide-react";
import { LogoutButton } from "@/components/admin/logout-button";
import { useState } from "react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const primary = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboardIcon },
  { href: "/admin/contacts", label: "Contacts", icon: UsersIcon },
  { href: "/admin/conversations", label: "Conversations", icon: MessageSquareIcon },
  { href: "/admin/opportunities", label: "Opportunities", icon: KanbanIcon },
];

const toolTop = [
  { href: "/admin/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/admin/estimates", label: "Estimates", icon: FileTextIcon },
  { href: "/admin/contracts", label: "Contracts", icon: FileSignatureIcon },
  { href: "/admin/invoices", label: "Invoices", icon: ReceiptIcon },
  { href: "/admin/packages", label: "Packages", icon: PackageIcon },
];

const toolRest = [
  { href: "/admin/delivery", label: "Deliveries", icon: ClapperboardIcon },
  { href: "/admin/automations", label: "Automations", icon: WorkflowIcon },
  { href: "/admin/preferences", label: "Preferences", icon: SettingsIcon },
  { href: "/admin/connections", label: "Connections", icon: PlugIcon },
];

const templateLink = { href: "/admin/automations/templates", label: "Templates", icon: LayoutTemplateIcon };

function active(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function pageLabel(pathname: string) {
  if (pathname === "/admin") return "Dashboard";
  const items = [...primary, ...toolTop, ...toolRest, templateLink].filter((item) => item.href !== "/admin");
  const match = items
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  if (match) {
    if (match.href === "/admin/contacts" && pathname !== "/admin/contacts") return "Contact";
    return match.label;
  }
  return "Studio";
}

function SideLink({
  href,
  label,
  icon: Icon,
  pathname,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboardIcon;
  pathname: string;
  onNavigate?: () => void;
}) {
  const on = active(pathname, href) && (href !== "/admin/automations" || !active(pathname, templateLink.href));
  return (
    <Link href={href} onClick={onNavigate} aria-current={on ? "page" : undefined} className="studio-nav-link">
      <Icon className="size-[18px] shrink-0" strokeWidth={1.75} />
      {label}
    </Link>
  );
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const link = (item: (typeof primary)[number]) => <SideLink key={item.href} {...item} pathname={pathname} onNavigate={onNavigate} />;
  return (
    <>
      <p className="studio-nav-label">Clients</p>
      {primary.map(link)}
      <p className="studio-nav-label">Sales</p>
      {toolTop.map(link)}
      <p className="studio-nav-label">Delivery</p>
      {link(toolRest[0])}
      <p className="studio-nav-label">Settings</p>
      {link(toolRest[1])}
      {link(templateLink)}
      {link(toolRest[2])}
      {link(toolRest[3])}
    </>
  );
}

// Searches contacts by name, email or phone, the same search the Contacts page runs.
export function StudioSearch({ id }: { id: string }) {
  return (
    <form action="/admin/contacts" method="get" role="search" className="studio-search">
      <SearchIcon className="size-4 shrink-0 text-[var(--studio-muted)]" strokeWidth={1.75} aria-hidden />
      <label htmlFor={id} className="sr-only">Search contacts</label>
      <input id={id} name="q" type="search" placeholder="Search contacts…" autoComplete="off" />
    </form>
  );
}

export function StudioTopbar() {
  const pathname = usePathname();
  return (
    <div className="studio-topbar sticky top-0 z-20 hidden h-[var(--studio-topbar-h)] items-center justify-between gap-4 border-b border-[var(--studio-border)] px-6 md:flex">
      <StudioSearch id="studio-search-top" />
      <p className="truncate text-sm font-medium text-[var(--studio-muted)]">{pageLabel(pathname)}</p>
    </div>
  );
}

export function AdminNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[var(--studio-sidebar-w)] shrink-0 flex-col border-r border-[var(--studio-border)] bg-white md:flex">
        <Link href="/admin" className="flex h-[var(--studio-topbar-h)] items-center gap-2.5 px-5 text-[1.05rem] font-bold tracking-tight">
          <span aria-hidden className="inline-flex size-8 items-center justify-center rounded-lg bg-[var(--studio-primary)] text-white"><ClapperboardIcon className="size-4" strokeWidth={2} /></span>
          Spangler Studio
        </Link>
        <nav aria-label="Studio" className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3">
          <NavLinks pathname={pathname} />
          <div className="mt-auto border-t border-[var(--studio-border)] pt-3">
            <LogoutButton className="studio-nav-link w-full text-left" />
          </div>
        </nav>
      </aside>
      <header className="studio-topbar sticky top-0 z-30 border-b border-[var(--studio-border)] md:hidden">
        <div className="flex items-center gap-3 px-3 py-2">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger aria-label="Menu" className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-[var(--studio-border)] bg-white">
              <MenuIcon className="size-5" strokeWidth={1.75} />
            </SheetTrigger>
            {/* Focus the panel itself, not the search box, so the keyboard opens only when search is tapped. */}
            <SheetContent side="left" className="studio-shell w-[min(20rem,85vw)] gap-0 !bg-white p-0" onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}>
              <SheetTitle className="flex h-[var(--studio-topbar-h)] items-center px-5 text-base font-bold">Spangler Studio</SheetTitle>
              <div className="px-3 pb-2"><StudioSearch id="studio-search-menu" /></div>
              <nav aria-label="Studio" className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-4">
                <NavLinks pathname={pathname} onNavigate={() => setOpen(false)} />
                <div className="mt-4 border-t border-[var(--studio-border)] pt-3">
                  <LogoutButton className="studio-nav-link w-full text-left" />
                </div>
              </nav>
            </SheetContent>
          </Sheet>
          <Link href="/admin" className="min-w-0 flex-1 truncate text-right text-base font-bold leading-tight tracking-tight">
            {pathname === "/admin" ? "Spangler Dashboard" : <>Spangler Studio <span className="font-medium text-[var(--studio-muted)]">· {pageLabel(pathname)}</span></>}
          </Link>
        </div>
      </header>
    </>
  );
}
