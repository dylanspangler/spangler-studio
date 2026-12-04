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
  UsersIcon,
  WorkflowIcon,
  ClapperboardIcon,
  KanbanIcon,
} from "lucide-react";
import { LogoutButton } from "@/components/admin/logout-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
];

const templateLink = { href: "/admin/automations/templates", label: "Templates", icon: LayoutTemplateIcon };

const gearItems = [
  ...toolTop.map(({ href, label }) => ({ href, label })),
  { href: "/admin/delivery", label: "Deliveries" },
  { href: "/admin/automations", label: "Automations" },
];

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

function ToolsMenu() {
  const top = gearItems.filter((item) => item.href !== "/admin/delivery" && item.href !== "/admin/automations");
  return (
    <>
      {top.map((item) => (
        <DropdownMenuItem key={item.href} asChild>
          <Link href={item.href}>{item.label}</Link>
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild>
        <Link href="/admin/delivery">Deliveries</Link>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild>
        <Link href="/admin/automations">Automations</Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <Link href={templateLink.href}>Templates</Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <Link href="/admin/preferences">Preferences</Link>
      </DropdownMenuItem>
      <div className="p-1">
        <LogoutButton className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent" />
      </div>
    </>
  );
}

function SideLink({
  href,
  label,
  icon: Icon,
  pathname,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboardIcon;
  pathname: string;
}) {
  const on = active(pathname, href) && (href !== "/admin/automations" || !active(pathname, templateLink.href));
  return (
    <Link
      href={href}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${on ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
    >
      <Icon className="size-4 shrink-0" />
      {label}
    </Link>
  );
}

export function AdminNav() {
  const pathname = usePathname();
  const toolsActive = gearItems.some((item) => active(pathname, item.href)) || active(pathname, "/admin/preferences");

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-background md:flex">
        <Link href="/admin" className="px-4 py-5 font-heading text-xl">
          Spangler Studio
        </Link>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-3">
          {primary.map((item) => (
            <SideLink key={item.href} {...item} pathname={pathname} />
          ))}
          <div className="my-3 border-t" />
          {toolTop.map((item) => (
            <SideLink key={item.href} {...item} pathname={pathname} />
          ))}
          <div className="my-3 border-t" />
          <SideLink {...toolRest[0]} pathname={pathname} />
          <div className="my-3 border-t" />
          <SideLink {...toolRest[1]} pathname={pathname} />
          <SideLink {...templateLink} pathname={pathname} />
          <SideLink {...toolRest[2]} pathname={pathname} />
          <div className="mt-auto pt-4">
            <LogoutButton className="w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent" />
          </div>
        </nav>
      </aside>
      <header className="sticky top-0 z-30 border-b bg-background md:hidden">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="min-w-0">
            <Link href="/admin" className="block truncate font-heading text-lg leading-tight">
              Spangler Studio
            </Link>
            <p className="truncate text-sm font-medium">{pageLabel(pathname)}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="grid grid-cols-2 gap-1 text-[10px] leading-tight">
              <Link href="/admin" className={`rounded px-1.5 py-1 ${active(pathname, "/admin") ? "bg-primary text-primary-foreground" : "bg-muted"}`}>Dashboard</Link>
              <Link href="/admin/contacts" className={`rounded px-1.5 py-1 ${active(pathname, "/admin/contacts") ? "bg-primary text-primary-foreground" : "bg-muted"}`}>Contacts</Link>
              <Link href="/admin/opportunities" className={`rounded px-1.5 py-1 ${active(pathname, "/admin/opportunities") ? "bg-primary text-primary-foreground" : "bg-muted"}`}>Opportunities</Link>
              <Link href="/admin/conversations" className={`rounded px-1.5 py-1 ${active(pathname, "/admin/conversations") ? "bg-primary text-primary-foreground" : "bg-muted"}`}>Conversations</Link>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Tools"
                className={`inline-flex size-10 items-center justify-center rounded-md border ${toolsActive ? "bg-primary text-primary-foreground" : ""}`}
              >
                <SettingsIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <ToolsMenu />
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
    </>
  );
}
