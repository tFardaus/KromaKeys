"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import {
  Boxes,
  FolderTree,
  LayoutDashboard,
  Menu,
  Package,
  Receipt,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const items = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", icon: Receipt },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/settings", label: "Settings", icon: Settings },
] as const;

/** usePathname() is request data on dynamic routes, so the links stream in behind Suspense. */
function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavList pathname={null} />}>
      <ActiveNavLinks onNavigate={onNavigate} />
    </Suspense>
  );
}

function ActiveNavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return <NavList pathname={usePathname()} onNavigate={onNavigate} />;
}

function NavList({ pathname, onNavigate }: { pathname: string | null; onNavigate?: () => void }) {
  return (
    <ul className="grid gap-0.5">
      {items.map(({ href, label, icon: Icon, ...rest }) => {
        const active =
          pathname !== null &&
          ("exact" in rest && rest.exact ? pathname === href : pathname.startsWith(href));
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm text-slate transition-colors hover:bg-surface-raised hover:text-ivory",
                active && "bg-surface-raised text-ivory",
              )}
            >
              <Icon className={cn("size-4", active && "text-violet-text")} aria-hidden />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AdminSidebarNav() {
  return (
    <nav aria-label="Admin">
      <NavLinks />
    </nav>
  );
}

export function AdminMobileNav({ footer }: { footer?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label="Open menu" className="lg:hidden">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 bg-surface p-0">
        <SheetHeader className="border-b border-line px-4 py-4">
          <SheetTitle className="font-heading text-base">KromaKeys Admin</SheetTitle>
        </SheetHeader>
        <nav aria-label="Admin" className="p-3">
          <NavLinks onNavigate={() => setOpen(false)} />
        </nav>
        {footer && <div className="mt-auto border-t border-line p-3">{footer}</div>}
      </SheetContent>
    </Sheet>
  );
}
