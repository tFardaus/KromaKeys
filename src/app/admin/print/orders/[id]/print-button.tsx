"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center gap-2 rounded-md bg-neutral-900 px-4 text-sm text-white print:hidden"
    >
      <Printer className="size-4" aria-hidden /> Print
    </button>
  );
}
