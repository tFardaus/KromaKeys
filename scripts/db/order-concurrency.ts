// Phase 4 checks against the real order services (tasks.md 21.3, 24.4, checkpoint 26).
// Creates a throwaway product with stock 1, races orders and cancels, then deletes
// everything it created. It consumes a few order numbers in the current year's sequence.
//   npx tsx --conditions=react-server scripts/db/order-concurrency.ts
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const { db } = await import("../../src/lib/db");
  const { placeOrder } = await import("../../src/server/orders/place-order");
  const { cancelOrder, advanceOrder } = await import("../../src/server/orders/status");

  const results: [string, boolean, string][] = [];
  const stamp = Date.now().toString(36);
  const category = await db.category.findFirstOrThrow({
    where: { slug: "switches" },
    select: { id: true },
  });
  const zone = await db.deliveryZone.findFirstOrThrow({
    where: { isActive: true },
    select: { id: true, fee: true },
  });
  const admin = await db.adminUser.findFirstOrThrow({ select: { id: true } });

  const product = await db.product.create({
    data: {
      name: `Concurrency Test ${stamp}`,
      slug: `concurrency-test-${stamp}`,
      type: "ACCESSORY",
      status: "ACTIVE",
      description: "Temporary product for the order concurrency check.",
      categoryId: category.id,
      priceFrom: 500,
      specs: { custom: [] },
      variants: {
        create: [{ name: "Only one", sku: `CT-${stamp}`.toUpperCase(), price: 500, stock: 1 }],
      },
    },
    include: { variants: true },
  });
  const variantId = product.variants[0]!.id;
  const orderIds: string[] = [];

  try {
    // 1. Five customers race for the last unit.
    const attempts = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        placeOrder({
          customerName: `Racer ${i}`,
          customerPhone: `0171${String(10000000 + i).slice(1)}`,
          shippingAddress: "House 1, Road 2, Test Area, Dhaka",
          deliveryZoneId: zone.id,
          items: [{ variantId, quantity: 1 }],
        }),
      ),
    );
    const wins = attempts.filter((a) => a.ok);
    const shortages = attempts.filter((a) => !a.ok && a.reason === "OUT_OF_STOCK");
    const stockAfter = (await db.productVariant.findUniqueOrThrow({ where: { id: variantId } }))
      .stock;
    results.push([
      "Concurrent orders for the last unit: exactly one succeeds",
      wins.length === 1 && shortages.length === 4 && stockAfter === 0,
      `${wins.length} ok, ${shortages.length} out of stock, stock now ${stockAfter}`,
    ]);

    const win = wins[0];
    if (!win || !win.ok) throw new Error("no winning order");
    const order = await db.order.findUniqueOrThrow({
      where: { orderNumber: win.orderNumber },
      include: { items: true, statusEvents: true },
    });
    orderIds.push(order.id);
    results.push([
      "Order totals come from the database (500 + zone fee) with snapshots and a Pending event",
      order.total === 500 + zone.fee &&
        order.items[0]?.sku === `CT-${stamp}`.toUpperCase() &&
        order.statusEvents[0]?.status === "PENDING",
      `${order.orderNumber} total ${order.total}`,
    ]);
    const movements = await db.stockMovement.count({
      where: { variantId, reason: "ORDER_PLACED" },
    });
    results.push([
      "Rejected orders changed no stock (one ORDER_PLACED movement)",
      movements === 1,
      `${movements} movements`,
    ]);

    // 2. Sequential order numbers.
    await db.productVariant.update({ where: { id: variantId }, data: { stock: 2 } });
    const a = await placeOrder({
      customerName: "Seq A",
      customerPhone: "01811000001",
      shippingAddress: "House 1, Road 2, Test Area, Dhaka",
      deliveryZoneId: zone.id,
      items: [{ variantId, quantity: 1 }],
    });
    const b = await placeOrder({
      customerName: "Seq B",
      customerPhone: "01811000002",
      shippingAddress: "House 1, Road 2, Test Area, Dhaka",
      deliveryZoneId: zone.id,
      items: [{ variantId, quantity: 1 }],
    });
    for (const r of [a, b])
      if (r.ok)
        orderIds.push(
          (await db.order.findUniqueOrThrow({ where: { orderNumber: r.orderNumber } })).id,
        );
    const seq = (n: string) => Number(n.split("-")[2]);
    results.push([
      "Order numbers are sequential and zero-padded",
      a.ok &&
        b.ok &&
        seq(b.orderNumber) === seq(a.orderNumber) + 1 &&
        /^KK-\d{4}-\d{4,}$/.test(a.orderNumber),
      a.ok && b.ok ? `${a.orderNumber} → ${b.orderNumber}` : "order failed",
    ]);

    // 3. Status machine: invalid jumps are rejected.
    const skip = await advanceOrder({
      orderId: order.id,
      from: "PENDING",
      to: "SHIPPED",
      adminId: admin.id,
    });
    const confirm = await advanceOrder({
      orderId: order.id,
      from: "PENDING",
      to: "CONFIRMED",
      adminId: admin.id,
    });
    const stale = await advanceOrder({
      orderId: order.id,
      from: "PENDING",
      to: "CONFIRMED",
      adminId: admin.id,
    });
    results.push([
      "Status machine rejects skips and stale updates",
      !skip.ok && confirm.ok && !stale.ok && stale.reason === "CONFLICT",
      `skip=${skip.ok ? "ok" : skip.reason}, confirm=${confirm.ok}, stale=${stale.ok ? "ok" : stale.reason}`,
    ]);

    // 4. Concurrent cancels restore stock exactly once.
    const before = (await db.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock;
    const cancels = await Promise.all(
      Array.from({ length: 4 }, () => cancelOrder({ orderId: order.id, adminId: admin.id })),
    );
    const after = (await db.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock;
    const restoredMoves = await db.stockMovement.count({
      where: { orderId: order.id, reason: "ORDER_CANCELLED" },
    });
    results.push([
      "Concurrent cancels restore stock exactly once",
      cancels.filter((c) => c.ok).length === 1 && after === before + 1 && restoredMoves === 1,
      `${cancels.filter((c) => c.ok).length} succeeded, stock ${before} → ${after}, ${restoredMoves} movement`,
    ]);
    const delivered = await advanceOrder({
      orderId: order.id,
      from: "CANCELLED",
      to: "DELIVERED",
      adminId: admin.id,
    });
    results.push([
      "Cancelled is final",
      !delivered.ok,
      delivered.ok ? "changed" : delivered.reason,
    ]);

    // 5. Rate limiter: 12 concurrent hits against a limit of 10 in one window.
    const { hitRateLimit } = await import("../../src/server/security/rate-limit");
    const key = `test:${stamp}`;
    const hits = await Promise.all(Array.from({ length: 12 }, () => hitRateLimit(key, 10, 600)));
    const allowed = hits.filter((h) => h.allowed).length;
    await db.rateLimitBucket.delete({ where: { key } });
    results.push([
      "Rate limiter allows exactly the limit under concurrency",
      allowed === 10,
      `${allowed} of 12 allowed`,
    ]);
    // 6. Per-phone limit (Requirement 26.5): 6 parallel orders from one phone, limit 3.
    await db.productVariant.update({ where: { id: variantId }, data: { stock: 10 } });
    const phoneAttempts = await Promise.all(
      Array.from({ length: 6 }, () =>
        placeOrder({
          customerName: "Same Phone",
          customerPhone: "01799999999",
          shippingAddress: "House 1, Road 2, Test Area, Dhaka",
          deliveryZoneId: zone.id,
          items: [{ variantId, quantity: 1 }],
          maxOrdersPerPhonePerHour: 3,
        }),
      ),
    );
    const placed = phoneAttempts.filter((a) => a.ok);
    const blocked = phoneAttempts.filter((a) => !a.ok && a.reason === "PHONE_LIMIT");
    const extra = await db.order.findMany({
      where: { orderNumber: { in: placed.flatMap((a) => (a.ok ? [a.orderNumber] : [])) } },
      select: { id: true },
    });
    orderIds.push(...extra.map((o) => o.id));
    results.push([
      "Per-phone limit holds under parallel submits",
      placed.length === 3 && blocked.length === 3,
      `${placed.length} placed, ${blocked.length} blocked`,
    ]);
  } finally {
    // Clean up everything this script created.
    await db.stockMovement.deleteMany({ where: { variantId } });
    await db.order.deleteMany({ where: { id: { in: orderIds } } });
    await db.product.delete({ where: { id: product.id } });
    await db.$disconnect();
  }

  const width = Math.max(...results.map(([n]) => n.length));
  for (const [name, ok, detail] of results)
    console.log(`${ok ? "PASS" : "FAIL"}  ${name.padEnd(width)}  ${detail}`);
  process.exit(results.every(([, ok]) => ok) ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
