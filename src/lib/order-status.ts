/** Order Status rules (Requirement 18.4). Pure, shared by admin, tracking, and services. */

export const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatusKey = (typeof ORDER_STATUSES)[number];

/** The delivery timeline shown to customers, in order. */
export const FULFILLMENT_STEPS = ["PENDING", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"] as const;

export const ORDER_STATUS_LABEL: Record<OrderStatusKey, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  PACKED: "Packed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const NEXT_STATUS: Record<OrderStatusKey, readonly OrderStatusKey[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransition(from: OrderStatusKey, to: OrderStatusKey): boolean {
  return NEXT_STATUS[from].includes(to);
}

/** The forward step from a status, if any (used for the primary admin action). */
export function nextFulfillmentStep(from: OrderStatusKey): OrderStatusKey | null {
  return NEXT_STATUS[from].find((s) => s !== "CANCELLED") ?? null;
}

export const CANCELLABLE: readonly OrderStatusKey[] = ["PENDING", "CONFIRMED", "PACKED", "SHIPPED"];
