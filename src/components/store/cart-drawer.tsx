"use client";

import Image from "next/image";
import Link from "next/link";
import { Loader2, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { formatBDT } from "@/lib/money";
import { productPath } from "@/lib/seo/urls";
import { cartCount, cartSubtotal, useCart, useCartDrawer } from "@/stores/cart";
import { closeCartDrawer, openCartDrawer } from "@/stores/cart-drawer";

/**
 * Header cart button plus the slide-over cart (Requirement 2.4, 7.2–7.7). The button is the
 * Sheet trigger, so Radix traps focus while open, closes on Escape and returns focus to it.
 */
export function CartDrawer() {
  const lines = useCart((s) => s.lines);
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const { open, notes, refreshing } = useCartDrawer();
  const count = cartCount(lines);
  const subtotal = cartSubtotal(lines);

  // Load the saved cart after mount, so server and client HTML match.
  useEffect(() => {
    void useCart.persist.rehydrate();
  }, []);

  return (
    <Sheet open={open} onOpenChange={(v) => (v ? openCartDrawer() : closeCartDrawer())}>
      <SheetTrigger className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3 font-mono text-sm text-ivory transition-colors hover:border-line-strong">
        <ShoppingBag className="size-4" aria-hidden />
        {/* Remounts on change, which replays the bump animation (reduced motion: none). */}
        <span
          key={count}
          className="inline-block animate-[kk-bump_320ms_var(--ease-out-expo)]"
          aria-hidden
        >
          {count}
        </span>
        <span className="sr-only">
          Open cart, {count} {count === 1 ? "item" : "items"}
        </span>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="w-full gap-0 bg-bg p-0 sm:max-w-md"
        showCloseButton={false}
      >
        <SheetHeader className="flex-row items-center justify-between border-b border-line px-5 py-4">
          <SheetTitle className="font-heading text-xl font-bold tracking-[-0.02em]">
            Your cart <span className="font-mono text-sm font-normal text-slate">({count})</span>
          </SheetTitle>
          <SheetDescription className="sr-only">
            Items in your cart and the subtotal
          </SheetDescription>
          <button
            type="button"
            onClick={closeCartDrawer}
            className="inline-flex size-10 items-center justify-center rounded-lg text-slate hover:text-ivory"
            aria-label="Close cart"
          >
            <X className="size-5" aria-hidden />
          </button>
        </SheetHeader>

        {(notes.length > 0 || refreshing) && (
          <div className="border-b border-line px-5 py-3 text-sm" role="status" aria-live="polite">
            {refreshing ? (
              <span className="inline-flex items-center gap-2 text-slate">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Checking prices and stock…
              </span>
            ) : (
              <ul className="grid gap-1 text-warning">
                {notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {lines.length === 0 ? (
          <div className="grid flex-1 content-center justify-items-center gap-4 px-5 text-center">
            <p className="font-heading text-lg font-bold">Your cart is empty</p>
            <p className="max-w-xs text-sm text-slate">
              Switches, keycap sets and accessories are all in the shop.
            </p>
            <Link
              href="/shop"
              onClick={closeCartDrawer}
              className="keycap inline-flex h-11 items-center rounded-lg bg-violet px-5 text-sm font-medium text-on-violet hover:bg-violet-hover"
            >
              Browse the shop
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-5">
              {lines.map((l) => (
                <li
                  key={l.variantId}
                  className="grid grid-cols-[4rem_minmax(0,1fr)] gap-4 border-b border-line py-4"
                >
                  <div className="relative size-16 overflow-hidden rounded-md border border-line bg-surface">
                    {l.image && (
                      <Image src={l.image.url} alt="" fill sizes="64px" className="object-cover" />
                    )}
                  </div>
                  <div className="grid gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={productPath(l.slug)}
                          onClick={closeCartDrawer}
                          className="line-clamp-2 text-sm font-medium text-ivory hover:underline"
                        >
                          {l.name}
                        </Link>
                        <p className="font-mono text-xs text-slate">
                          {l.variantName} · {formatBDT(l.price)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => remove(l.variantId)}
                        className="-mt-1 -mr-2 inline-flex size-9 shrink-0 items-center justify-center rounded-md text-slate hover:text-ivory"
                        aria-label={`Remove ${l.name}, ${l.variantName}`}
                      >
                        <X className="size-4" aria-hidden />
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <div
                        className="inline-flex h-9 items-center rounded-md border border-line"
                        role="group"
                        aria-label={`Quantity for ${l.name}, ${l.variantName}`}
                      >
                        <button
                          type="button"
                          onClick={() => setQuantity(l.variantId, l.quantity - 1)}
                          disabled={l.quantity <= 1}
                          className="inline-flex size-9 items-center justify-center text-ivory disabled:text-slate/50"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="size-3.5" aria-hidden />
                        </button>
                        <output className="w-7 text-center font-mono text-sm">{l.quantity}</output>
                        <button
                          type="button"
                          onClick={() => setQuantity(l.variantId, l.quantity + 1)}
                          disabled={l.quantity >= Math.min(l.maxQuantity, 20)}
                          className="inline-flex size-9 items-center justify-center text-ivory disabled:text-slate/50"
                          aria-label="Increase quantity"
                        >
                          <Plus className="size-3.5" aria-hidden />
                        </button>
                      </div>
                      <p className="font-mono text-sm text-ivory">
                        {formatBDT(l.price * l.quantity)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <SheetFooter className="gap-3 border-t border-line px-5 py-5">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-slate">Subtotal</span>
                <span className="font-mono text-lg text-ivory" aria-live="polite">
                  {formatBDT(subtotal)}
                </span>
              </div>
              <p className="text-xs text-slate">
                Delivery fee is added at checkout. You pay cash when it arrives.
              </p>
              <Link
                href="/checkout"
                onClick={closeCartDrawer}
                className="keycap inline-flex h-12 items-center justify-center rounded-lg bg-violet px-6 font-medium text-on-violet hover:bg-violet-hover"
              >
                Check out
              </Link>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
