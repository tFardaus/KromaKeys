"use client";

import { useEffect } from "react";
import { useCart } from "@/stores/cart";

/**
 * Empties the cart when the confirmation page first shows this order. The flag is keyed by
 * order token, so revisiting the page later never wipes a new cart (design.md "Place order").
 */
export function ClearCartOnce({ token }: { token: string }) {
  useEffect(() => {
    const key = `kk-cleared:${token}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      // Storage disabled: clear anyway, the cart couldn't persist either.
    }
    const clear = () => useCart.getState().clear();
    if (useCart.persist.hasHydrated()) clear();
    else {
      const off = useCart.persist.onFinishHydration(() => {
        clear();
        off();
      });
      void useCart.persist.rehydrate();
    }
  }, [token]);
  return null;
}
