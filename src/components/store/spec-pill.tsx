import { cn } from "@/lib/utils";

/** Short spec summary on product cards, e.g. "Linear · 45g" or "PBT · Cherry" (Requirement 5.2–5.3). */
export function SpecPill({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-sm border border-line bg-bg px-2 font-mono text-xs text-slate",
        className,
      )}
    >
      {children}
    </span>
  );
}
