"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Per-line quantity cap (Requirement 6.9). */
export const MAX_LINE_QUANTITY = 20;

export type CartLine = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  variantName: string;
  sku: string;
  /** Display snapshot; the server re-prices at checkout. */
  price: number;
  image: { url: string; alt: string } | null;
  quantity: number;
  /** Stock when added, so the stepper can cap quantity. Checkout re-checks stock. */
  maxQuantity: number;
};

type CartState = {
  lines: CartLine[];
  add: (line: Omit<CartLine, "quantity">, quantity: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
};

const cap = (q: number, max: number) =>
  Math.max(1, Math.min(Math.floor(q), max, MAX_LINE_QUANTITY));

/**
 * Cart in localStorage (design.md "Cart"). Hydration is manual (`skipHydration`) so the
 * server HTML and the first client render agree; `useCartHydration` rehydrates after mount.
 */
export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (line, quantity) =>
        set((s) => {
          const existing = s.lines.find((l) => l.variantId === line.variantId);
          if (existing) {
            // Duplicate add merges into the existing line.
            return {
              lines: s.lines.map((l) =>
                l.variantId === line.variantId
                  ? { ...l, ...line, quantity: cap(l.quantity + quantity, line.maxQuantity) }
                  : l,
              ),
            };
          }
          return { lines: [...s.lines, { ...line, quantity: cap(quantity, line.maxQuantity) }] };
        }),
      setQuantity: (variantId, quantity) =>
        set((s) => ({
          lines: s.lines.map((l) =>
            l.variantId === variantId ? { ...l, quantity: cap(quantity, l.maxQuantity) } : l,
          ),
        })),
      remove: (variantId) =>
        set((s) => ({ lines: s.lines.filter((l) => l.variantId !== variantId) })),
      clear: () => set({ lines: [] }),
    }),
    {
      name: "kk-cart",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ lines: s.lines }),
    },
  ),
);

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
export const cartSubtotal = (lines: CartLine[]) =>
  lines.reduce((n, l) => n + l.price * l.quantity, 0);

/** Drawer state (not persisted). `notes` lists what the last server refresh changed. */
export const useCartDrawer = create<{ open: boolean; notes: string[]; refreshing: boolean }>(
  () => ({
    open: false,
    notes: [],
    refreshing: false,
  }),
);
