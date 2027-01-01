import { cn } from "@/lib/utils";
import { stockStatus } from "@/lib/stock";

/** Stock as a counted readout in words, never color alone (Requirement 5.4, 25.5). */
export function stockLabel(stock: number, threshold: number, opts: { count?: boolean } = {}) {
  const status = stockStatus(stock, threshold);
  if (status === "out_of_stock") return { status, text: "Out of stock" };
  if (status === "low_stock") return { status, text: `Low stock, ${stock} left` };
  return { status, text: opts.count ? `${stock} in stock` : "In stock" };
}

export function StockText({
  stock,
  threshold,
  count,
  className,
}: {
  stock: number;
  threshold: number;
  /** Show the unit count when stock is healthy too ("18 in stock") */
  count?: boolean;
  className?: string;
}) {
  const { status, text } = stockLabel(stock, threshold, { count });
  return (
    <span
      className={cn(
        "font-mono",
        status === "in_stock" && "text-success",
        status === "low_stock" && "text-warning",
        status === "out_of_stock" && "text-slate",
        className,
      )}
    >
      {text}
    </span>
  );
}
