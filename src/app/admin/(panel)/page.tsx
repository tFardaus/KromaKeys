import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/admin/order-status-badge";
import { PageHeader } from "@/components/admin/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatBDT } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

async function getDashboard() {
  const settings = await db.storeSettings.findUnique({ where: { id: 1 } });
  const threshold = settings?.lowStockThreshold ?? 5;
  const activeVariant = { isActive: true, product: { status: { not: "ARCHIVED" as const } } };

  const [activeOrders, pendingOrders, revenue, lowStock, outOfStock, recent] = await Promise.all([
    db.order.count({ where: { status: { not: "CANCELLED" } } }),
    db.order.count({ where: { status: "PENDING" } }),
    db.order.aggregate({ where: { status: "DELIVERED" }, _sum: { total: true } }),
    db.productVariant.count({ where: { ...activeVariant, stock: { gt: 0, lte: threshold } } }),
    db.productVariant.count({ where: { ...activeVariant, stock: 0 } }),
    db.order.findMany({
      orderBy: { placedAt: "desc" },
      take: 10,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        total: true,
        status: true,
        placedAt: true,
      },
    }),
  ]);

  return {
    activeOrders,
    pendingOrders,
    collected: revenue._sum.total ?? 0,
    lowStock,
    outOfStock,
    threshold,
    recent,
  };
}

function Kpi({
  label,
  value,
  note,
  href,
  tone,
}: {
  label: string;
  value: string;
  note?: string;
  href?: string;
  tone?: "warning";
}) {
  const body = (
    <>
      <p className="text-sm text-slate">{label}</p>
      <p
        className={cn(
          "mt-2 font-mono text-3xl font-medium text-ivory",
          tone === "warning" && "text-warning",
        )}
      >
        {value}
      </p>
      {note && <p className="mt-1 text-xs text-slate">{note}</p>}
    </>
  );
  const cls = "block rounded-lg border border-line bg-surface p-5";
  return href ? (
    <Link href={href} className={cn(cls, "transition-colors hover:border-line-strong")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export default async function DashboardPage() {
  await requireAdmin();
  const d = await getDashboard();
  const stockAlerts = d.lowStock + d.outOfStock;

  return (
    <>
      <PageHeader title="Dashboard" description="Cash on delivery orders and stock at a glance." />

      <section aria-label="Key numbers" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Active orders"
          value={String(d.activeOrders)}
          note="All orders except cancelled"
          href="/admin/orders"
        />
        <Kpi
          label="Pending COD orders"
          value={String(d.pendingOrders)}
          note="Waiting for confirmation"
          href="/admin/orders?status=PENDING"
          tone={d.pendingOrders > 0 ? "warning" : undefined}
        />
        <Kpi
          label="Collected revenue"
          value={formatBDT(d.collected)}
          note="From delivered orders"
        />
        <Kpi
          label="Stock alerts"
          value={String(stockAlerts)}
          note={`${d.lowStock} low (≤ ${d.threshold}), ${d.outOfStock} out of stock`}
          href="/admin/inventory?status=alerts"
          tone={stockAlerts > 0 ? "warning" : undefined}
        />
      </section>

      <section aria-labelledby="recent-orders" className="mt-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="recent-orders" className="text-lg">
            Recent orders
          </h2>
          <Link href="/admin/orders" className="text-sm text-violet-text hover:underline">
            View all orders
          </Link>
        </div>
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          {d.recent.length === 0 ? (
            <p className="p-6 text-sm text-slate">
              No orders yet. New cash on delivery orders will appear here as soon as they&apos;re
              placed.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden md:table-cell">Placed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.recent.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-mono text-violet-text hover:underline"
                      >
                        {o.orderNumber}
                      </Link>
                    </TableCell>
                    <TableCell>{o.customerName}</TableCell>
                    <TableCell className="text-right font-mono">{formatBDT(o.total)}</TableCell>
                    <TableCell>
                      <OrderStatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="hidden text-slate md:table-cell">
                      {formatDateTime(o.placedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </section>
    </>
  );
}
