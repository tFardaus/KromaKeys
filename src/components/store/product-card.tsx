import Image from "next/image";
import Link from "next/link";
import { specPills } from "@/lib/product-specs";
import { cn } from "@/lib/utils";
import { productPath } from "@/lib/seo/urls";
import type { ProductCardData } from "@/server/catalog/queries";
import { PriceDisplay } from "./price-display";
import { productStockStatus } from "@/lib/stock";
import { StockText } from "./stock-text";

const SIZES = "(min-width:1280px) 25vw, (min-width:768px) 33vw, 50vw";

/**
 * One cell of a ruled product sheet: 1:1 image with its origin ticket, name, spec, price and
 * stock. The whole cell is one link (Requirement 5.1–5.6).
 */
export function ProductCard({
  product: p,
  threshold,
  headingLevel = 3,
  priority = false,
}: {
  product: ProductCardData;
  threshold: number;
  headingLevel?: 2 | 3;
  priority?: boolean;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const pills = specPills(p);
  return (
    <article className="group relative flex flex-col gap-3 border-r border-b border-line p-3 sm:p-4">
      <div className="relative aspect-square overflow-hidden rounded-md bg-surface-raised">
        {p.image ? (
          <Image
            src={p.image.url}
            alt={p.image.alt}
            fill
            sizes={SIZES}
            priority={priority}
            className="object-cover transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid h-full place-items-center text-sm text-slate">No photo yet</div>
        )}
        <span className="absolute bottom-2 left-2 rounded-sm border border-line bg-bg/90 px-1.5 py-0.5 font-mono text-[0.6875rem] text-slate">
          {p.brand}
        </span>
      </div>
      <Heading className="font-heading text-[0.9375rem] leading-snug font-medium tracking-tight text-ivory sm:text-base">
        <Link
          href={productPath(p.slug)}
          className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
        >
          {p.name}
        </Link>
      </Heading>
      <div className="mt-auto grid gap-1.5">
        {pills.length > 0 && <p className="font-mono text-xs text-slate">{pills.join(" · ")}</p>}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <PriceDisplay
            price={p.price}
            compareAtPrice={p.compareAtPrice}
            from={p.hasPriceRange}
            size="sm"
          />
          <StockText
            stock={p.totalStock}
            status={productStockStatus([p.maxVariantStock], threshold)}
            threshold={threshold}
            className="text-xs"
          />
        </div>
      </div>
      {/* The link covers the cell, so the cell shows the focus ring. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden outline-2 -outline-offset-2 outline-violet-text group-has-[a:focus-visible]:block"
      />
    </article>
  );
}

/** Ruled sheet of product cells: shared borders, no floating cards. */
export function ProductSheet({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 border-t border-l border-line md:grid-cols-3 xl:grid-cols-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
