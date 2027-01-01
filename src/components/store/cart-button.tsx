"use client";

import { ShoppingBag } from "lucide-react";
import { useEffect } from "react";
import { cartCount, useCart } from "@/stores/cart";

/** Header cart control with the item count (Requirement 2.1). The drawer arrives with checkout. */
export function CartButton() {
  const count = useCart((s) => cartCount(s.lines));

  // Load the saved cart after mount, so server and client HTML match.
  useEffect(() => {
    void useCart.persist.rehydrate();
  }, []);

  return (
    <span
      className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3 font-mono text-sm text-ivory"
      aria-live="polite"
    >
      <ShoppingBag className="size-4" aria-hidden />
      <span>
        <span className="sr-only">Cart, </span>
        {count}
        <span className="sr-only"> {count === 1 ? "item" : "items"}</span>
      </span>
    </span>
  );
}
