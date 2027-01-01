"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { fail, invalid, ok, type ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/lib/auth";
import { tags } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { id } from "@/schemas/common";
import { adjustStock } from "@/server/inventory/adjust";

const adjustSchema = z.object({
  variantId: id,
  mode: z.enum(["set", "add", "remove"]),
  value: z.coerce
    .number({ error: "Enter a number." })
    .int("Use a whole number.")
    .min(0, "Use a positive number.")
    .max(100_000, "That's more than 100,000 units."),
  note: z.string().trim().max(200, "Keep the note under 200 characters.").optional(),
});

export async function adjustStockAction(input: unknown): Promise<ActionResult<{ stock: number }>> {
  const admin = await requireAdmin();
  const parsed = adjustSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { variantId, mode, value, note } = parsed.data;

  const res = await adjustStock({
    variantId,
    adminId: admin.id,
    note,
    change:
      mode === "set"
        ? { kind: "set", value }
        : { kind: "delta", value: mode === "add" ? value : -value },
  });

  if (!res.ok) {
    if (res.reason === "NOT_FOUND") return fail("This variant no longer exists. Reload the page.");
    if (res.reason === "NO_CHANGE") return fail("Stock is already at that number.");
    return fail(`Only ${res.stock} in stock. Stock can't go below zero.`, {
      value: `Only ${res.stock} in stock.`,
    });
  }

  updateTag(tags.product(res.productId));
  updateTag(tags.products);
  return ok({ stock: res.stock }, `Stock updated to ${res.stock}.`);
}

export type MovementRow = {
  id: string;
  delta: number;
  stockAfter: number;
  reason: "INITIAL" | "ORDER_PLACED" | "ORDER_CANCELLED" | "MANUAL_ADJUSTMENT";
  note: string | null;
  orderId: string | null;
  orderNumber: string | null;
  adminName: string | null;
  createdAt: string;
};

/** Recent Stock Movements for one variant (Requirement 17.6). */
export async function getStockMovements(variantId: string): Promise<ActionResult<MovementRow[]>> {
  await requireAdmin();
  if (!id.safeParse(variantId).success) return fail("Variant not found.");

  const rows = await db.stockMovement.findMany({
    where: { variantId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      delta: true,
      stockAfter: true,
      reason: true,
      note: true,
      orderId: true,
      createdAt: true,
      admin: { select: { name: true } },
    },
  });
  const orderIds = rows.flatMap((r) => (r.orderId ? [r.orderId] : []));
  const orders = orderIds.length
    ? await db.order.findMany({
        where: { id: { in: orderIds } },
        select: { id: true, orderNumber: true },
      })
    : [];
  const numbers = new Map(orders.map((o) => [o.id, o.orderNumber]));

  return ok(
    rows.map((r) => ({
      id: r.id,
      delta: r.delta,
      stockAfter: r.stockAfter,
      reason: r.reason,
      note: r.note,
      orderId: r.orderId,
      orderNumber: r.orderId ? (numbers.get(r.orderId) ?? null) : null,
      adminName: r.admin?.name ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
  );
}
