import { cn } from "@/lib/utils";
import type { StockStatus } from "@/lib/stock";

type StockBadgeProps = {
  status: StockStatus;
  /** Units left, shown for low stock ("3 left"). */
  units?: number;
  className?: string;
};

const styles: Record<StockStatus, string> = {
  in_stock: "border-success/30 bg-success/10 text-success",
  low_stock: "border-warning/30 bg-warning/10 text-warning",
  out_of_stock: "border-line-strong bg-surface-raised text-slate",
};

const dot: Record<StockStatus, string> = {
  in_stock: "bg-success",
  low_stock: "bg-warning",
  out_of_stock: "bg-slate",
};

/** Stock status as text plus color, never color alone (Requirement 25.5). */
export function StockBadge({ status, units, className }: StockBadgeProps) {
  const label =
    status === "in_stock"
      ? "In stock"
      : status === "low_stock"
        ? units != null
          ? `Only ${units} left`
          : "Low stock"
        : "Out of stock";

  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-sm border px-2 font-mono text-xs whitespace-nowrap",
        styles[status],
        className,
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", dot[status])} />
      {label}
    </span>
  );
}
