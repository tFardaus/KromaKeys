"use server";

import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { zodFieldErrors } from "@/lib/action-result";
import { tags } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { checkoutSchema } from "@/schemas/checkout";
import { clientIp, pseudonym } from "@/server/security/client";
import { hitRateLimit } from "@/server/security/rate-limit";
import { placeOrder, type Shortage } from "@/server/orders/place-order";

export type CheckoutState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string>;
      shortages?: Shortage[];
      unavailable?: { variantId: string; name: string }[];
    }
  /** Honeypot hit: looks like success, creates nothing (Requirement 26.6). */
  | { status: "received" };

const ORDERS_PER_PHONE_PER_HOUR = 3;
const LIMIT_MESSAGE =
  "This number has placed several orders in the last hour. Please call us to place another order, or try again later.";

function parseItems(raw: FormDataEntryValue | null): unknown {
  if (typeof raw !== "string" || raw.length > 10_000) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

/** Checkout form action (useActionState). Validates everything again on the server. */
export async function placeOrderAction(
  _prev: CheckoutState,
  form: FormData,
): Promise<CheckoutState> {
  // Honeypot: real people never see or fill this field.
  const trap = form.get("contact_pref");
  if (typeof trap === "string" && trap.trim() !== "") return { status: "received" };

  const parsed = checkoutSchema.safeParse({
    customerName: form.get("customerName") ?? "",
    customerPhone: form.get("customerPhone") ?? "",
    shippingAddress: form.get("shippingAddress") ?? "",
    deliveryZoneId: form.get("deliveryZoneId") ?? "",
    customerNote: form.get("customerNote") ?? "",
    items: parseItems(form.get("items")),
  });
  if (!parsed.success) {
    const fieldErrors = zodFieldErrors(parsed.error);
    const itemsError = Object.keys(fieldErrors).some((k) => k.startsWith("items"));
    return {
      status: "error",
      message: itemsError
        ? "Your cart couldn't be read. Refresh the page and try again."
        : "Check the highlighted fields.",
      fieldErrors,
    };
  }
  const input = parsed.data;

  // Per-IP attempt cap, so rotating phone numbers can't drain stock. The per-phone cap
  // (Requirement 26.5) is enforced atomically inside the order transaction.
  const ip = await clientIp();
  if (ip !== "unknown" && !(await hitRateLimit(`order-ip:${pseudonym(ip)}`, 15, 3600)).allowed) {
    return { status: "error", message: LIMIT_MESSAGE };
  }
  const result = await placeOrder({
    ...input,
    customerNote: input.customerNote || undefined,
    maxOrdersPerPhonePerHour: ORDERS_PER_PHONE_PER_HOUR,
  });

  if (!result.ok) {
    switch (result.reason) {
      case "OUT_OF_STOCK":
        return {
          status: "error",
          message: "Some items don't have enough stock left. Update your cart and try again.",
          shortages: result.shortages,
        };
      case "UNAVAILABLE":
        return {
          status: "error",
          message: "Some items are no longer available. Remove them from your cart and try again.",
          unavailable: result.items,
        };
      case "ZONE_INACTIVE":
        return {
          status: "error",
          message: "That delivery zone isn't available any more. Choose another one.",
          fieldErrors: { deliveryZoneId: "Choose another delivery zone." },
        };
      case "PHONE_LIMIT":
        return { status: "error", message: LIMIT_MESSAGE };
      case "EMPTY_CART":
        return { status: "error", message: "Your cart is empty." };
    }
  }

  // Storefront stock changed: refresh affected products in the background (design.md matrix).
  for (const id of result.productIds) revalidateTag(tags.product(id), "max");
  revalidateTag(tags.products, "max");

  redirect(`/order/${result.confirmationToken}`);
}

// ---------------------------------------------------------------- Cart refresh

export type CartLineStatus = {
  variantId: string;
  /** false when the variant, its product or its category is no longer sold */
  available: boolean;
  price: number;
  stock: number;
  name: string;
  variantName: string;
};

const refreshSchema = z.array(z.string().regex(/^[a-z0-9]{20,32}$/)).max(30);

/** Current price, stock and availability for cart lines (Requirement 7.5). */
export async function getCartLines(variantIds: unknown): Promise<CartLineStatus[]> {
  const parsed = refreshSchema.safeParse(variantIds);
  if (!parsed.success || parsed.data.length === 0) return [];
  const rows = await db.productVariant.findMany({
    where: { id: { in: parsed.data } },
    select: {
      id: true,
      name: true,
      price: true,
      stock: true,
      isActive: true,
      product: { select: { name: true, status: true, category: { select: { isActive: true } } } },
    },
  });
  const found = new Map(rows.map((r) => [r.id, r]));
  return parsed.data.map((id) => {
    const r = found.get(id);
    if (!r)
      return { variantId: id, available: false, price: 0, stock: 0, name: "", variantName: "" };
    return {
      variantId: id,
      available: r.isActive && r.product.status === "ACTIVE" && r.product.category.isActive,
      price: r.price,
      stock: Math.max(0, r.stock),
      name: r.product.name,
      variantName: r.name,
    };
  });
}
