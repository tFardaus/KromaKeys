"use client";

import { getCartLines } from "@/actions/checkout";
import { formatBDT } from "@/lib/money";
import { MAX_LINE_QUANTITY, useCart } from "./cart";

/**
 * Refreshes every cart line from the server and applies what changed: new prices, lower
 * stock, items no longer sold (Requirement 7.5). Returns one plain sentence per change.
 */
export async function reconcileCart(): Promise<string[]> {
  const { lines } = useCart.getState();
  if (lines.length === 0) return [];
  const fresh = await getCartLines(lines.map((l) => l.variantId));
  const byId = new Map(fresh.map((f) => [f.variantId, f]));
  const notes: string[] = [];

  // Read again: the customer may have edited the cart while the request ran.
  const current = useCart.getState().lines;
  const next = current.flatMap((l) => {
    const f = byId.get(l.variantId);
    if (!f) return [l];
    const label = `${l.name}, ${l.variantName}`;
    if (!f.available) {
      notes.push(`${label} is no longer available and was removed.`);
      return [];
    }
    if (f.stock === 0) {
      notes.push(`${label} just sold out and was removed.`);
      return [];
    }
    let line = { ...l, maxQuantity: Math.min(f.stock, MAX_LINE_QUANTITY) };
    if (f.price !== l.price) {
      notes.push(`${label} is now ${formatBDT(f.price)} (was ${formatBDT(l.price)}).`);
      line = { ...line, price: f.price };
    }
    if (l.quantity > f.stock) {
      notes.push(`Only ${f.stock} of ${label} left, so your quantity was lowered to ${f.stock}.`);
      line = { ...line, quantity: f.stock };
    }
    return [line];
  });
  useCart.setState({ lines: next });
  return notes;
}
