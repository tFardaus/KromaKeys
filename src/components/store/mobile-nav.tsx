"use client";

import dynamic from "next/dynamic";
import { Menu } from "lucide-react";
import { useState } from "react";
import type { NavLink } from "./mobile-nav-sheet";

const MobileNavSheet = dynamic(() => import("./mobile-nav-sheet"), { ssr: false });
const BUTTON_ID = "mobile-nav-button";

/** Slide-over navigation below 768px (Requirement 2.3). The sheet loads on first open. */
export function MobileNav({ links }: { links: NavLink[] }) {
  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  return (
    <>
      <button
        id={BUTTON_ID}
        type="button"
        onClick={() => {
          setEverOpened(true);
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Open menu"
        className="inline-flex size-10 items-center justify-center rounded-lg border border-line text-ivory md:hidden"
      >
        <Menu className="size-5" aria-hidden />
      </button>
      {everOpened && (
        <MobileNavSheet
          links={links}
          open={open}
          onOpenChange={setOpen}
          returnFocusId={BUTTON_ID}
        />
      )}
    </>
  );
}
