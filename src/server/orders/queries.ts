import "server-only";
import { db } from "@/lib/db";

const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;

/** Used by the proxy so an unknown confirmation link gets a real 404 (Requirement 20.7). */
export async function orderTokenExists(token: string): Promise<boolean> {
  if (!TOKEN.test(token)) return false;
  const row = await db.order.findUnique({
    where: { confirmationToken: token },
    select: { id: true },
  });
  return row !== null;
}

/** Full order for the customer's confirmation page. Token lookups are never cached. */
export async function getOrderByToken(token: string) {
  if (!TOKEN.test(token)) return null;
  return db.order.findUnique({
    where: { confirmationToken: token },
    select: {
      orderNumber: true,
      status: true,
      customerName: true,
      customerPhone: true,
      shippingAddress: true,
      customerNote: true,
      deliveryZoneName: true,
      shippingFee: true,
      subtotal: true,
      total: true,
      placedAt: true,
      items: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          productName: true,
          productSlug: true,
          variantName: true,
          sku: true,
          imageUrl: true,
          unitPrice: true,
          quantity: true,
          lineTotal: true,
        },
      },
    },
  });
}

export type OrderForCustomer = NonNullable<Awaited<ReturnType<typeof getOrderByToken>>>;
