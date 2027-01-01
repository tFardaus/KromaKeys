"use server";

import { db } from "@/lib/db";
import { FULFILLMENT_STEPS, type OrderStatusKey } from "@/lib/order-status";
import { trackingSchema } from "@/schemas/checkout";
import { hitRateLimit } from "@/server/security/rate-limit";
import { clientIp, pseudonym } from "@/server/security/client";

export type TrackingResult = {
  orderNumber: string;
  status: OrderStatusKey;
  /** ISO time each step was first reached; cancelled orders carry cancelledAt instead */
  steps: { status: OrderStatusKey; at: string | null }[];
  cancelledAt: string | null;
  items: { name: string; variantName: string; quantity: number; lineTotal: number }[];
  shippingFee: number;
  total: number;
  placedAt: string;
};

export type TrackState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: { orderNumber?: string; phone?: string } }
  | { status: "found"; order: TrackingResult };

const NOT_FOUND =
  "We couldn't find an order with those details. Check the order number and mobile number.";

/**
 * Order lookup by order number + phone (Requirement 11). Results are only returned to this
 * request, never cached or put in a URL. 10 lookups per IP per 10 minutes.
 */
export async function trackOrder(_prev: TrackState, form: FormData): Promise<TrackState> {
  const parsed = trackingSchema.safeParse({
    orderNumber: String(form.get("orderNumber") ?? ""),
    phone: String(form.get("phone") ?? ""),
  });
  if (!parsed.success) {
    const fe: { orderNumber?: string; phone?: string } = {};
    for (const i of parsed.error.issues) {
      const k = i.path[0] as "orderNumber" | "phone";
      fe[k] ??= i.message;
    }
    return { status: "error", message: "Check the highlighted fields.", fieldErrors: fe };
  }

  const ip = await clientIp();
  const allowed =
    ip === "unknown" || (await hitRateLimit(`track:${pseudonym(ip)}`, 10, 600)).allowed;
  if (!allowed) {
    return {
      status: "error",
      message: "Too many lookups from this connection. Please wait a few minutes and try again.",
    };
  }

  const order = await db.order.findUnique({
    where: { orderNumber: parsed.data.orderNumber },
    select: {
      orderNumber: true,
      customerPhone: true,
      status: true,
      shippingFee: true,
      total: true,
      placedAt: true,
      items: {
        orderBy: { id: "asc" },
        select: { productName: true, variantName: true, quantity: true, lineTotal: true },
      },
      statusEvents: { orderBy: { createdAt: "asc" }, select: { status: true, createdAt: true } },
    },
  });
  // Same message whether the number doesn't exist or the phone doesn't match (Requirement 11.4).
  if (!order || order.customerPhone !== parsed.data.phone)
    return { status: "error", message: NOT_FOUND };

  const firstAt = (s: OrderStatusKey) =>
    order.statusEvents.find((e) => e.status === s)?.createdAt.toISOString() ?? null;
  return {
    status: "found",
    order: {
      orderNumber: order.orderNumber,
      status: order.status,
      steps: FULFILLMENT_STEPS.map((s) => ({
        status: s,
        at: s === "PENDING" ? (firstAt(s) ?? order.placedAt.toISOString()) : firstAt(s),
      })),
      cancelledAt: order.status === "CANCELLED" ? firstAt("CANCELLED") : null,
      items: order.items.map((i) => ({
        name: i.productName,
        variantName: i.variantName,
        quantity: i.quantity,
        lineTotal: i.lineTotal,
      })),
      shippingFee: order.shippingFee,
      total: order.total,
      placedAt: order.placedAt.toISOString(),
    },
  };
}
