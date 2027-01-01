"use client";

import { Moon, Sun } from "lucide-react";
import { applyTheme } from "@/lib/theme";

/**
 * Switches between light and dark. The icon and label come from the `.dark` class on <html>
 * through CSS, so the button needs no client state and never mismatches during hydration.
 */
export function ThemeToggle() {
  return (
    <button
      type="button"
      onClick={() =>
        applyTheme(document.documentElement.classList.contains("dark") ? "light" : "dark")
      }
      className="inline-flex size-10 items-center justify-center rounded-lg border border-line text-slate transition-colors hover:text-ivory"
    >
      <Moon className="size-4 dark:hidden" aria-hidden />
      <Sun className="hidden size-4 dark:block" aria-hidden />
      <span className="sr-only dark:hidden">Switch to dark mode</span>
      <span className="sr-only hidden dark:inline">Switch to light mode</span>
    </button>
  );
}
