import { cn } from "@/lib/utils";
import { formatBDT } from "@/lib/money";

type PriceDisplayProps = {
  price: number;
  compareAtPrice?: number | null;
  /** Prefix the price with "From" when variants have different prices. */
  from?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const sizes = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-2xl",
} as const;

/** Prices in JetBrains Mono with tabular digits; compare-at shown struck through (Requirement 5.5). */
export function PriceDisplay({
  price,
  compareAtPrice,
  from = false,
  size = "md",
  className,
}: PriceDisplayProps) {
  const onSale = compareAtPrice != null && compareAtPrice > price;
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-2 font-mono", sizes[size], className)}>
      {from && <span className="font-sans text-[0.8em] text-slate">From</span>}
      <span className="font-medium text-ivory">{formatBDT(price)}</span>
      {onSale && (
        <s className="text-[0.85em] text-slate decoration-slate/70">
          <span className="sr-only">Was </span>
          {formatBDT(compareAtPrice)}
        </s>
      )}
    </p>
  );
}
