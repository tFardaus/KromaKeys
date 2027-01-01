/**
 * Joins class names, skipping falsy values. Unlike `cn` it doesn't resolve Tailwind
 * conflicts, so it costs nothing in the browser. Use it in storefront client components,
 * which only ever combine non-conflicting classes; keep `cn` where callers override styles.
 */
export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
