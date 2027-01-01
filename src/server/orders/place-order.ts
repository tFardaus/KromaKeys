import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { dhakaYear } from "@/lib/dates";
import { db } from "@/lib/db";
import { table } from "@/server/sql";

export type PlaceOrderInput = {
  customerName: string;
  /** Normalized 01XXXXXXXXX */
  customerPhone: string;
  shippingAddress: string;
  deliveryZoneId: string;
  customerNote?: string;
  items: { variantId: string; quantity: number }[];
  /** Reject when this phone already has this many orders in the last hour (Requirement 26.5). */
  maxOrdersPerPhonePerHour?: number;
};

export type Shortage = { variantId: string; name: string; requested: number; available: number };

export type PlaceOrderResult =
  | { ok: true; orderNumber: string; confirmationToken: string; productIds: string[] }
  | { ok: false; reason: "OUT_OF_STOCK"; shortages: Shortage[] }
  | { ok: false; reason: "UNAVAILABLE"; items: { variantId: string; name: string }[] }
  | { ok: false; reason: "ZONE_INACTIVE" | "EMPTY_CART" | "PHONE_LIMIT" };

/** Order Number: KK-<Dhaka year>-<sequence, at least 4 digits> (Requirement 9.7). */
export const formatOrderNumber = (year: number, seq: number) =>
  `KK-${year}-${String(seq).padStart(4, "0")}`;

class Rollback extends Error {
  constructor(readonly result: Exclude<PlaceOrderResult, { ok: true }>) {
    super(result.reason);
  }
}

type LockedRow = {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
  isActive: boolean;
  productId: string;
  productName: string;
  productSlug: string;
  productStatus: string;
  categoryActive: boolean;
};

/**
 * Places a COD order in one transaction (design.md "Place order", Requirement 9):
 * lock variants in id order → reject unavailable → conditional decrement per variant →
 * roll back on any shortage → next per-year number → order, snapshots, first status
 * event and stock movements. Prices come from the locked rows, never from the client.
 */
export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  // Merge duplicate lines, then sort by id so concurrent orders lock rows in the same order.
  const merged = new Map<string, number>();
  for (const it of input.items)
    merged.set(it.variantId, Math.min(20, (merged.get(it.variantId) ?? 0) + it.quantity));
  const items = [...merged]
    .map(([variantId, quantity]) => ({ variantId, quantity }))
    .sort((a, b) => (a.variantId < b.variantId ? -1 : 1));
  if (items.length === 0) return { ok: false, reason: "EMPTY_CART" };

  const zone = await db.deliveryZone.findFirst({
    where: { id: input.deliveryZoneId, isActive: true },
    select: { id: true, name: true, fee: true },
  });
  if (!zone) return { ok: false, reason: "ZONE_INACTIVE" };

  try {
    return await db.$transaction(
      async (tx) => {
        if (input.maxOrdersPerPhonePerHour !== undefined) {
          // Serialise orders from the same phone so the count below can't be raced.
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"order-phone:" + input.customerPhone}))`;
          const recent = await tx.order.count({
            where: {
              customerPhone: input.customerPhone,
              placedAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
            },
          });
          if (recent >= input.maxOrdersPerPhonePerHour) {
            throw new Rollback({ ok: false, reason: "PHONE_LIMIT" });
          }
        }
        const ids = items.map((i) => i.variantId);
        const rows = await tx.$queryRaw<LockedRow[]>`
          SELECT v."id", v."name", v."sku", v."price", v."stock", v."isActive",
                 p."id" AS "productId", p."name" AS "productName", p."slug" AS "productSlug",
                 p."status"::text AS "productStatus", c."isActive" AS "categoryActive"
          FROM ${table("ProductVariant")} v
          JOIN ${table("Product")} p ON p."id" = v."productId"
          JOIN ${table("Category")} c ON c."id" = p."categoryId"
          WHERE v."id" IN (${Prisma.join(ids)})
          ORDER BY v."id"
          FOR UPDATE OF v`;
        const byId = new Map(rows.map((r) => [r.id, r]));

        const unavailable = items
          .map((i) => ({ i, r: byId.get(i.variantId) }))
          .filter(({ r }) => !r || !r.isActive || r.productStatus !== "ACTIVE" || !r.categoryActive)
          .map(({ i, r }) => ({
            variantId: i.variantId,
            name: r ? `${r.productName}, ${r.name}` : "An item in your cart",
          }));
        if (unavailable.length)
          throw new Rollback({ ok: false, reason: "UNAVAILABLE", items: unavailable });

        // Conditional decrement: succeeds only when enough stock remains (Requirement 9.2).
        const after = new Map<string, number>();
        const shortages: Shortage[] = [];
        for (const it of items) {
          const updated = await tx.$queryRaw<{ stock: number }[]>`
            UPDATE ${table("ProductVariant")} SET "stock" = "stock" - ${it.quantity}, "updatedAt" = now()
            WHERE "id" = ${it.variantId} AND "stock" >= ${it.quantity}
            RETURNING "stock"`;
          const r = byId.get(it.variantId)!;
          if (updated.length === 0) {
            shortages.push({
              variantId: it.variantId,
              name: `${r.productName}, ${r.name}`,
              requested: it.quantity,
              available: r.stock,
            });
          } else {
            after.set(it.variantId, updated[0]!.stock);
          }
        }
        if (shortages.length) throw new Rollback({ ok: false, reason: "OUT_OF_STOCK", shortages });

        const year = dhakaYear();
        const counter = await tx.$queryRaw<{ lastValue: number }[]>`
          INSERT INTO ${table("OrderCounter")} ("year", "lastValue") VALUES (${year}, 1)
          ON CONFLICT ("year") DO UPDATE SET "lastValue" = ${table("OrderCounter")}."lastValue" + 1
          RETURNING "lastValue"`;
        const orderNumber = formatOrderNumber(year, counter[0]!.lastValue);
        const confirmationToken = randomBytes(24).toString("base64url"); // 192 bits (Requirement 10.3)

        const images = await tx.productImage.findMany({
          where: { productId: { in: [...new Set(rows.map((r) => r.productId))] }, position: 0 },
          select: { productId: true, url: true },
        });
        const imageOf = new Map(images.map((i) => [i.productId, i.url]));

        const lines = items.map((it) => {
          const r = byId.get(it.variantId)!;
          return {
            variantId: r.id,
            productId: r.productId,
            productName: r.productName,
            productSlug: r.productSlug,
            variantName: r.name,
            sku: r.sku,
            imageUrl: imageOf.get(r.productId) ?? null,
            unitPrice: r.price,
            quantity: it.quantity,
            lineTotal: r.price * it.quantity,
          };
        });
        const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);

        const order = await tx.order.create({
          data: {
            orderNumber,
            confirmationToken,
            customerName: input.customerName,
            customerPhone: input.customerPhone,
            shippingAddress: input.shippingAddress,
            customerNote: input.customerNote || null,
            deliveryZoneId: zone.id,
            deliveryZoneName: zone.name,
            shippingFee: zone.fee,
            subtotal,
            total: subtotal + zone.fee,
            items: { create: lines },
            statusEvents: { create: { status: "PENDING" } },
          },
          select: { id: true },
        });

        await tx.stockMovement.createMany({
          data: items.map((it) => ({
            variantId: it.variantId,
            delta: -it.quantity,
            stockAfter: after.get(it.variantId)!,
            reason: "ORDER_PLACED" as const,
            orderId: order.id,
            note: orderNumber,
          })),
        });

        return {
          ok: true as const,
          orderNumber,
          confirmationToken,
          productIds: [...new Set(rows.map((r) => r.productId))],
        };
      },
      { timeout: 10_000, maxWait: 5_000 },
    );
  } catch (err) {
    if (err instanceof Rollback) return err.result;
    throw err;
  }
}
