import "server-only";
import { db } from "@/lib/db";

/** Full order for the customer's confirmation page. Token lookups are never cached. */
export async function getOrderByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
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
