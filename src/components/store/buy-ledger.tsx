"use client";

import { Minus, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { toast } from "sonner";
import { formatBDT } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { VariantData } from "@/server/catalog/queries";
import { MAX_LINE_QUANTITY, useCart } from "@/stores/cart";
import { stockLabel } from "./stock-text";

export type LedgerProduct = {
  id: string;
  slug: string;
  name: string;
  variantLabel: string;
  variants: VariantData[];
  image: { url: string; alt: string } | null;
};

/** Valid ?variant= wins; else the first in-stock variant; else the first (Requirement 6.6). */
function initialVariant(variants: VariantData[], sku?: string | null): VariantData {
  const bySku = sku ? variants.find((v) => v.sku.toLowerCase() === sku.toLowerCase()) : undefined;
  return bySku ?? variants.find((v) => v.stock > 0) ?? variants[0]!;
}

/**
 * The docket's ledger: one row per variant with SKU, price and stock, the quantity stepper
 * and Add to cart. Choosing a row moves the violet rule and updates the button in place.
 */
export function BuyLedger({
  product,
  threshold,
  initialSku,
  syncUrl = false,
}: {
  product: LedgerProduct;
  threshold: number;
  initialSku?: string | null;
  /** Write the selection to ?variant= with history replacement (product page only) */
  syncUrl?: boolean;
}) {
  const [selected, setSelected] = useState(() => initialVariant(product.variants, initialSku));
  const [quantity, setQuantity] = useState(1);
  const add = useCart((s) => s.add);
  const groupId = useId();
  const multiple = product.variants.length > 1;
  const max = Math.max(0, Math.min(selected.stock, MAX_LINE_QUANTITY));
  const qty = Math.min(Math.max(1, quantity), Math.max(1, max));
  const soldOut = selected.stock <= 0;

  function choose(v: VariantData) {
    setSelected(v);
    setQuantity(1);
    if (syncUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set("variant", v.sku);
      window.history.replaceState(null, "", url);
    }
  }

  function addToCart() {
    if (soldOut) return;
    add(
      {
        variantId: selected.id,
        productId: product.id,
        slug: product.slug,
        name: product.name,
        variantName: selected.name,
        sku: selected.sku,
        price: selected.price,
        image: product.image,
        maxQuantity: max,
      },
      qty,
    );
    toast.success(`Added to cart: ${product.name}, ${selected.name} × ${qty}`);
  }

  const renderRow = (v: VariantData) => {
    const active = v.id === selected.id;
    const stock = stockLabel(v.stock, threshold, { count: true });
    const onSale = v.compareAtPrice !== null && v.compareAtPrice > v.price;
    const cells = (
      <>
        <span className="font-sans text-[0.9375rem] text-ivory [grid-area:name]">{v.name}</span>
        <span className="text-xs text-slate [grid-area:sku] sm:text-sm">{v.sku}</span>
        <span className="text-right text-ivory [grid-area:price] sm:text-left">
          {formatBDT(v.price)}
          {onSale && (
            <s className="ml-2 text-xs text-slate">
              <span className="sr-only">was </span>
              {formatBDT(v.compareAtPrice!)}
            </s>
          )}
        </span>
        <span
          className={cn(
            "text-right text-xs [grid-area:stock] sm:text-left sm:text-sm",
            stock.status === "in_stock" && "text-success",
            stock.status === "low_stock" && "text-warning",
            stock.status === "out_of_stock" && "text-slate",
          )}
        >
          {stock.text}
        </span>
      </>
    );
    const rowClass = cn(
      "grid items-baseline gap-x-4 gap-y-1 rounded-md border px-3 py-3 font-mono text-sm",
      "[grid-template-areas:'name_price'_'sku_stock'] grid-cols-[1fr_auto]",
      "sm:[grid-template-areas:'name_sku_price_stock'] sm:grid-cols-[1.4fr_1.2fr_1fr_1fr]",
      active ? "border-violet bg-violet/[0.06]" : "border-transparent",
    );
    if (!multiple)
      return (
        <div key={v.id} className={rowClass}>
          {cells}
        </div>
      );
    return (
      <label
        key={v.id}
        className={cn(
          rowClass,
          "cursor-pointer transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-violet-text",
          !active && "hover:border-line",
        )}
      >
        <input
          type="radio"
          name={groupId}
          value={v.sku}
          checked={active}
          onChange={() => choose(v)}
          className="sr-only"
        />
        {cells}
      </label>
    );
  };

  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-1">
        <legend className="sr-only">
          {multiple ? `Choose ${product.variantLabel.toLowerCase()}` : product.variantLabel}
        </legend>
        <div
          aria-hidden
          className="hidden grid-cols-[1.4fr_1.2fr_1fr_1fr] gap-x-4 border-b border-line px-3 pb-2 font-mono text-[0.6875rem] tracking-[0.08em] text-slate uppercase sm:grid"
        >
          <span>{product.variantLabel}</span>
          <span>SKU</span>
          <span>Price</span>
          <span>Stock</span>
        </div>
        {product.variants.map(renderRow)}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <div
          className="inline-flex h-12 items-center rounded-lg border border-line"
          role="group"
          aria-label="Quantity"
        >
          <button
            type="button"
            onClick={() => setQuantity(qty - 1)}
            disabled={soldOut || qty <= 1}
            className="inline-flex size-12 items-center justify-center text-ivory disabled:text-slate/50"
            aria-label="Decrease quantity"
          >
            <Minus className="size-4" aria-hidden />
          </button>
          <output className="w-8 text-center font-mono text-base text-ivory" aria-live="polite">
            {soldOut ? 0 : qty}
          </output>
          <button
            type="button"
            onClick={() => setQuantity(qty + 1)}
            disabled={soldOut || qty >= max}
            className="inline-flex size-12 items-center justify-center text-ivory disabled:text-slate/50"
            aria-label="Increase quantity"
          >
            <Plus className="size-4" aria-hidden />
          </button>
        </div>
        <button
          type="button"
          onClick={addToCart}
          disabled={soldOut}
          className="keycap inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-violet px-6 font-medium text-on-violet hover:bg-violet-hover disabled:bg-surface-raised disabled:text-slate disabled:shadow-none sm:flex-none"
        >
          {soldOut ? (
            "Out of stock"
          ) : (
            <>
              <span className="truncate">Add {multiple ? selected.name : ""} to cart</span>
              <span aria-hidden>·</span>
              <span className="font-mono">{formatBDT(selected.price * qty)}</span>
            </>
          )}
        </button>
      </div>
      <p className="text-sm text-slate">
        Pay cash when it arrives. Delivery fee is added at checkout.
      </p>
    </div>
  );
}

/** Product page version: reads ?variant= (inside <Suspense>) and keeps it in sync. */
export function BuyLedgerFromUrl(props: { product: LedgerProduct; threshold: number }) {
  const sku = useSearchParams().get("variant");
  return <BuyLedger {...props} initialSku={sku} syncUrl />;
}
