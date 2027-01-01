import "server-only";
import { db } from "@/lib/db";
import { canTransition, CANCELLABLE, type OrderStatusKey } from "@/lib/order-status";
import { table } from "@/server/sql";

export type StatusResult =
  | { ok: true; productIds: string[]; restored: number; skipped: number }
  | { ok: false; reason: "NOT_FOUND" | "INVALID" | "CONFLICT" | "ALREADY_FINAL" };

/**
 * Forward status change (design.md "Other status changes"). The update only matches while
 * the order is still in `from`, so two admins can't both advance it.
 */
export async function advanceOrder(args: {
  orderId: string;
  from: OrderStatusKey;
  to: OrderStatusKey;
  adminId: string;
  note?: string | null;
}): Promise<StatusResult> {
  if (args.to === "CANCELLED" || !canTransition(args.from, args.to))
    return { ok: false, reason: "INVALID" };
  return db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: args.orderId, status: args.from },
      data: { status: args.to },
    });
    if (updated.count === 0) {
      const exists = await tx.order.count({ where: { id: args.orderId } });
      return { ok: false, reason: exists ? "CONFLICT" : "NOT_FOUND" } as const;
    }
    await tx.orderStatusEvent.create({
      data: {
        orderId: args.orderId,
        status: args.to,
        adminId: args.adminId,
        note: args.note || null,
      },
    });
    return { ok: true, productIds: [], restored: 0, skipped: 0 } as const;
  });
}

/**
 * Cancel and restore stock exactly once (design.md "Cancel order", Requirement 18.6–18.8).
 * The conditional update on `stockRestoredAt IS NULL` is the idempotency guard: a second or
 * concurrent cancel matches zero rows and changes nothing.
 */
export async function cancelOrder(args: {
  orderId: string;
  adminId: string;
  note?: string | null;
}): Promise<StatusResult> {
  return db.$transaction(async (tx) => {
    const guarded = await tx.$executeRaw`
      UPDATE ${table("Order")} SET "status" = 'CANCELLED', "stockRestoredAt" = now(), "updatedAt" = now()
      WHERE "id" = ${args.orderId}
        AND "status"::text IN (${CANCELLABLE[0]}, ${CANCELLABLE[1]}, ${CANCELLABLE[2]}, ${CANCELLABLE[3]})
        AND "stockRestoredAt" IS NULL`;
    if (guarded === 0) {
      const exists = await tx.order.count({ where: { id: args.orderId } });
      return { ok: false, reason: exists ? "ALREADY_FINAL" : "NOT_FOUND" } as const;
    }

    const items = await tx.orderItem.findMany({
      where: { orderId: args.orderId },
      orderBy: { variantId: "asc" },
      select: { variantId: true, productId: true, quantity: true },
    });
    const order = await tx.order.findUniqueOrThrow({
      where: { id: args.orderId },
      select: { orderNumber: true },
    });

    let restored = 0;
    let skipped = 0;
    const productIds = new Set<string>();
    for (const it of items) {
      // Deleted variants can't take stock back; the order page flags them (Requirement 18.8).
      if (!it.variantId) {
        skipped++;
        continue;
      }
      const rows = await tx.$queryRaw<{ stock: number; productId: string }[]>`
        UPDATE ${table("ProductVariant")} SET "stock" = "stock" + ${it.quantity}, "updatedAt" = now()
        WHERE "id" = ${it.variantId}
        RETURNING "stock", "productId"`;
      const row = rows[0];
      if (!row) {
        skipped++;
        continue;
      }
      await tx.stockMovement.create({
        data: {
          variantId: it.variantId,
          delta: it.quantity,
          stockAfter: row.stock,
          reason: "ORDER_CANCELLED",
          orderId: args.orderId,
          adminId: args.adminId,
          note: order.orderNumber,
        },
      });
      productIds.add(row.productId);
      restored++;
    }

    await tx.orderStatusEvent.create({
      data: {
        orderId: args.orderId,
        status: "CANCELLED",
        adminId: args.adminId,
        note: args.note || null,
      },
    });
    return { ok: true, productIds: [...productIds], restored, skipped } as const;
  });
}
