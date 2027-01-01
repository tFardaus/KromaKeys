// Deletes CANCELLED orders created by the e2e suites (customer name starting "E2E "),
// with their stock movements, whose deltas net to zero once cancelled. Never touches
// other orders.
//   npx tsx --conditions=react-server scripts/db/cleanup-e2e-orders.ts
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const { db } = await import("../../src/lib/db");
  const orders = await db.order.findMany({
    where: {
      customerName: { startsWith: "E2E " },
      status: "CANCELLED",
      stockRestoredAt: { not: null },
    },
    select: { id: true, orderNumber: true },
  });
  const ids = orders.map((o) => o.id);
  if (ids.length) {
    await db.$transaction([
      db.stockMovement.deleteMany({ where: { orderId: { in: ids } } }),
      db.order.deleteMany({ where: { id: { in: ids } } }),
    ]);
  }
  console.log(
    `Removed ${ids.length} e2e order(s)${ids.length ? `: ${orders.map((o) => o.orderNumber).join(", ")}` : ""}`,
  );
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
