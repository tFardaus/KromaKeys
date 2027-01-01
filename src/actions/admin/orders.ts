"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/lib/auth";
import { tags } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { ORDER_STATUS_LABEL, ORDER_STATUSES } from "@/lib/order-status";
import { id } from "@/schemas/common";
import { advanceOrder, cancelOrder } from "@/server/orders/status";

const note = z.string().trim().max(500, "Keep the note under 500 characters.").optional();

const advanceSchema = z.object({
  orderId: id,
  from: z.enum(ORDER_STATUSES),
  to: z.enum(ORDER_STATUSES),
  note,
});

const CONFLICT = "This order was updated by someone else. Reload to see the latest status.";

/** Moves an order one step forward (Requirement 18.4–18.5). */
export async function advanceOrderAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = advanceSchema.safeParse(input);
  if (!parsed.success) return fail("That status change isn't allowed.");
  const res = await advanceOrder({ ...parsed.data, adminId: admin.id });
  if (!res.ok) {
    if (res.reason === "CONFLICT") return fail(CONFLICT);
    if (res.reason === "NOT_FOUND") return fail("Order not found.");
    return fail("That status change isn't allowed.");
  }
  return ok(undefined, `Order marked ${ORDER_STATUS_LABEL[parsed.data.to].toLowerCase()}.`);
}

/** Cancels an order and restores its stock once (Requirement 18.6–18.9). */
export async function cancelOrderAction(
  input: unknown,
): Promise<ActionResult<{ restored: number; skipped: number }>> {
  const admin = await requireAdmin();
  const parsed = z.object({ orderId: id, note }).safeParse(input);
  if (!parsed.success) return fail("Order not found.");
  const res = await cancelOrder({ ...parsed.data, adminId: admin.id });
  if (!res.ok) {
    if (res.reason === "ALREADY_FINAL")
      return fail("This order is already delivered or cancelled. Reload to see it.");
    return fail("Order not found.");
  }
  for (const p of res.productIds) updateTag(tags.product(p));
  if (res.productIds.length) updateTag(tags.products);
  const skippedNote = res.skipped
    ? ` ${res.skipped} ${res.skipped === 1 ? "item was" : "items were"} not restocked because the variant no longer exists.`
    : "";
  return ok(
    { restored: res.restored, skipped: res.skipped },
    `Order cancelled and stock restored.${skippedNote}`,
  );
}

/** Internal note, visible to admins only (Requirement 18.10). */
export async function addOrderNoteAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z
    .object({
      orderId: id,
      body: z
        .string()
        .trim()
        .min(1, "Write a note first.")
        .max(1000, "Keep notes under 1000 characters."),
    })
    .safeParse(input);
  if (!parsed.success)
    return fail(parsed.error.issues[0]?.message ?? "Write a note first.", {
      body: parsed.error.issues[0]?.message ?? "",
    });
  const exists = await db.order.count({ where: { id: parsed.data.orderId } });
  if (!exists) return fail("Order not found.");
  await db.orderNote.create({
    data: { orderId: parsed.data.orderId, body: parsed.data.body, adminId: admin.id },
  });
  return ok(undefined, "Note added.");
}
