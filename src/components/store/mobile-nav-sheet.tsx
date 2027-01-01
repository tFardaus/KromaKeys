"use client";

import Link from "next/link";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export type NavLink = { href: string; label: string };

/** Slide-over menu content, loaded on first open (see mobile-nav.tsx). */
export default function MobileNavSheet({
  links,
  open,
  onOpenChange,
  returnFocusId,
}: {
  links: NavLink[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusId: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-[min(20rem,85vw)] bg-bg"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          document.getElementById(returnFocusId)?.focus();
        }}
      >
        <SheetHeader className="border-b border-line">
          <SheetTitle className="font-heading text-lg">KromaKeys</SheetTitle>
          <SheetDescription className="sr-only">Site navigation</SheetDescription>
        </SheetHeader>
        <nav aria-label="Mobile">
          <ul className="px-4">
            {links.map((l) => (
              <li key={l.href} className="border-b border-line">
                <Link
                  href={l.href}
                  onClick={() => onOpenChange(false)}
                  className="flex min-h-12 items-center text-base text-ivory"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
