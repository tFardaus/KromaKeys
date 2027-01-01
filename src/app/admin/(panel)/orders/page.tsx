import type { Metadata } from "next";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/admin/order-status-badge";
import { PageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatBDT } from "@/lib/money";
import { ORDER_STATUS_LABEL, ORDER_STATUSES, type OrderStatusKey } from "@/lib/order-status";
import { formatBdPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 25;

/** Orders list: status tabs, search by order number or partial phone, newest first (Requirement 18.1–18.2). */
export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 40) : "";
  const rawStatus = typeof sp.status === "string" ? sp.status.toLowerCase() : "";
  const status = ORDER_STATUSES.find((s) => s.toLowerCase() === rawStatus) as
    OrderStatusKey | undefined;
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));

  const digits = q.replace(/\D/g, "");
  const where: Prisma.OrderWhereInput = {
    ...(status && { status }),
    ...(q && {
      OR: [
        { orderNumber: { contains: q.toUpperCase().replace(/\s+/g, "") } },
        // Phones are stored as 01XXXXXXXXX; "+880 17…" and "017…" both match.
        ...(digits.length >= 3
          ? [{ customerPhone: { contains: digits.replace(/^880?/, "0").replace(/^00/, "0") } }]
          : []),
      ],
    }),
  };

  const [orders, total, counts] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: [{ placedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        total: true,
        status: true,
        deliveryZoneName: true,
        placedAt: true,
      },
    }),
    db.order.count({ where }),
    db.order.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = (s?: OrderStatusKey) =>
    s
      ? (counts.find((c) => c.status === s)?._count._all ?? 0)
      : counts.reduce((n, c) => n + c._count._all, 0);

  const tabHref = (s?: OrderStatusKey) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s.toLowerCase());
    if (q) p.set("q", q);
    return `/admin/orders${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Orders" description="Newest first. Cash on delivery only." />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <nav aria-label="Order status" className="flex flex-wrap gap-1">
          {[undefined, ...ORDER_STATUSES].map((s) => {
            const active = status === s;
            return (
              <Link
                key={s ?? "all"}
                href={tabHref(s)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm",
                  active
                    ? "border-violet bg-violet/10 text-ivory"
                    : "border-line text-slate hover:text-ivory",
                )}
              >
                {s ? ORDER_STATUS_LABEL[s] : "All"}
                <span className="font-mono text-xs text-slate">{countOf(s)}</span>
              </Link>
            );
          })}
        </nav>
        <form method="get" action="/admin/orders" className="flex gap-2" role="search">
          {status && <input type="hidden" name="status" value={status.toLowerCase()} />}
          <label htmlFor="order-search" className="sr-only">
            Search by order number or phone
          </label>
          <Input
            id="order-search"
            name="q"
            defaultValue={q}
            placeholder="Order number or phone"
            className="h-9 w-60"
          />
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
      </div>

      {orders.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface p-6 text-sm text-slate">
          {q || status
            ? "No orders match these filters."
            : "No orders yet. They appear here as soon as a customer checks out."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Zone</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Placed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((o) => (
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
                  <TableCell className="font-mono">{formatBdPhone(o.customerPhone)}</TableCell>
                  <TableCell className="text-slate">{o.deliveryZoneName}</TableCell>
                  <TableCell className="text-right font-mono">{formatBDT(o.total)}</TableCell>
                  <TableCell>
                    <OrderStatusBadge status={o.status} />
                  </TableCell>
                  <TableCell className="text-slate">{formatDateTime(o.placedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        basePath="/admin/orders"
        params={sp}
      />
    </>
  );
}
