"use client";

import { useCartDrawer } from "./cart";
import { reconcileCart } from "./cart-reconcile";

/** Opens the drawer and refreshes prices and stock from the server (Requirement 7.5). */
export function openCartDrawer() {
  useCartDrawer.setState({ open: true, notes: [], refreshing: true });
  reconcileCart()
    .then((notes) => useCartDrawer.setState({ notes, refreshing: false }))
    .catch(() => useCartDrawer.setState({ refreshing: false }));
}

export function closeCartDrawer() {
  useCartDrawer.setState({ open: false });
}
