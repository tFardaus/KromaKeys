/** Light/dark mode. The choice is "light", "dark" or "system" (follow the OS). */
export type ThemeChoice = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "kk-theme";

/**
 * Runs in <head> before first paint so the page never flashes the wrong mode.
 * Kept tiny and dependency-free; it only reads localStorage and matchMedia.
 */
export const themeScript = `(function(){try{var c=localStorage.getItem("${THEME_STORAGE_KEY}");var d=c==="dark"||(c!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.classList.add("js");e.classList.toggle("dark",d);e.classList.toggle("light",!d);}catch(_){document.documentElement.classList.add("js");}})();`;

/** Applies a choice to <html> and saves it. Client-only. */
export function applyTheme(choice: ThemeChoice) {
  const dark =
    choice === "dark" ||
    (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.classList.toggle("light", !dark);
  try {
    if (choice === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Private mode or storage disabled: the choice lasts for this page only.
  }
}

export function readThemeChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}
