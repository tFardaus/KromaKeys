import "server-only";
import { db } from "@/lib/db";
import { table } from "@/server/sql";

export type StockChange = { kind: "set"; value: number } | { kind: "delta"; value: number };

export type AdjustResult =
  | { ok: true; stock: number; productId: string }
  | { ok: false; reason: "NEGATIVE" | "NOT_FOUND" | "NO_CHANGE"; stock?: number };

/**
 * Manual stock adjustment (Requirement 17.2–17.3). Locks the variant row, applies the
 * change, rejects anything that would go below zero, and records a Stock Movement.
 */
export async function adjustStock(args: {
  variantId: string;
  adminId: string;
  change: StockChange;
  note?: string | null;
}): Promise<AdjustResult> {
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ stock: number; productId: string }[]>`
      SELECT "stock", "productId" FROM ${table("ProductVariant")} WHERE "id" = ${args.variantId} FOR UPDATE`;
    const row = rows[0];
    if (!row) return { ok: false, reason: "NOT_FOUND" } as const;

    const next = args.change.kind === "set" ? args.change.value : row.stock + args.change.value;
    if (next < 0) return { ok: false, reason: "NEGATIVE", stock: row.stock } as const;
    const delta = next - row.stock;
    if (delta === 0) return { ok: false, reason: "NO_CHANGE", stock: row.stock } as const;

    await tx.productVariant.update({ where: { id: args.variantId }, data: { stock: next } });
    await tx.stockMovement.create({
      data: {
        variantId: args.variantId,
        delta,
        stockAfter: next,
        reason: "MANUAL_ADJUSTMENT",
        adminId: args.adminId,
        note: args.note || null,
      },
    });
    return { ok: true, stock: next, productId: row.productId } as const;
  });
}
