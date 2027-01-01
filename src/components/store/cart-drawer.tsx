"use client";

import dynamic from "next/dynamic";
import { ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { cartCount, useCart, useCartDrawer } from "@/stores/cart";
import { CART_BUTTON_ID, openCartDrawer } from "@/stores/cart-drawer";

// The sheet (Radix Dialog) downloads on first open, keeping it out of every page's first load.
const CartSheet = dynamic(() => import("./cart-sheet"), { ssr: false });

/** Header cart button (Requirement 2.1, 2.4). The drawer itself lives in cart-sheet.tsx. */
export function CartDrawer() {
  const count = useCart((s) => cartCount(s.lines));
  const open = useCartDrawer((s) => s.open);
  // Mount the sheet once it has been opened, and keep it mounted for its close animation.
  const [everOpened, setEverOpened] = useState(false);
  if (open && !everOpened) setEverOpened(true);

  // Load the saved cart after mount, so server and client HTML match.
  useEffect(() => {
    void useCart.persist.rehydrate();
  }, []);

  return (
    <>
      <button
        id={CART_BUTTON_ID}
        type="button"
        onClick={openCartDrawer}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3 font-mono text-sm text-ivory transition-colors hover:border-line-strong"
      >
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
      </button>
      {everOpened && <CartSheet />}
    </>
  );
}
