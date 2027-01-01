import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import { StockBadge } from "@/components/store/stock-badge";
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
import { db } from "@/lib/db";
import { stockStatus } from "@/lib/stock";
import { cn } from "@/lib/utils";
import { MovementHistory, StockAdjuster } from "./stock-controls";

export const metadata: Metadata = { title: "Inventory" };

const PAGE_SIZE = 50;
const FILTERS = [
  { value: "", label: "All" },
  { value: "alerts", label: "Needs attention" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
] as const;

export default async function InventoryPage({ searchParams }: PageProps<"/admin/inventory">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const status = FILTERS.find((f) => f.value && f.value === sp.status)?.value ?? "";
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));

  const settings = await db.storeSettings.findUnique({
    where: { id: 1 },
    select: { lowStockThreshold: true },
  });
  const threshold = settings?.lowStockThreshold ?? 5;

  const stockFilter: Prisma.ProductVariantWhereInput =
    status === "low"
      ? { stock: { gt: 0, lte: threshold } }
      : status === "out"
        ? { stock: 0 }
        : status === "alerts"
          ? { stock: { lte: threshold } }
          : {};

  const where: Prisma.ProductVariantWhereInput = {
    ...stockFilter,
    ...(status && { isActive: true, product: { status: { not: "ARCHIVED" } } }),
    ...(q && {
      OR: [
        { sku: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { product: { name: { contains: q, mode: "insensitive" } } },
      ],
    }),
  };

  const [variants, total] = await Promise.all([
    db.productVariant.findMany({
      where,
      orderBy: status
        ? [{ stock: "asc" }, { sku: "asc" }]
        : [{ product: { name: "asc" } }, { position: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        sku: true,
        stock: true,
        isActive: true,
        product: { select: { id: true, name: true, status: true } },
      },
    }),
    db.productVariant.count({ where }),
  ]);

  return (
    <>
      <PageHeader
        title="Inventory"
        description={`Low stock means ${threshold} or fewer units. Change the threshold in Settings.`}
      />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <nav aria-label="Stock filter" className="flex flex-wrap gap-1">
          {FILTERS.map((f) => {
            const params = new URLSearchParams();
            if (f.value) params.set("status", f.value);
            if (q) params.set("q", q);
            const href = `/admin/inventory${params.size ? `?${params}` : ""}`;
            const active = status === f.value;
            return (
              <Link
                key={f.value || "all"}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "h-9 rounded-md border px-3 text-sm leading-9",
                  active
                    ? "border-violet-text/50 bg-violet/15 text-ivory"
                    : "border-line text-slate hover:text-ivory",
                )}
              >
                {f.label}
              </Link>
            );
          })}
        </nav>
        <form method="get" role="search" className="flex gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <label className="sr-only" htmlFor="q">
            Search product or SKU
          </label>
          <Input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search product or SKU"
            className="h-9 w-56"
          />
          <Button type="submit" variant="outline" className="h-9">
            Search
          </Button>
        </form>
      </div>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        {variants.length === 0 ? (
          <p className="p-6 text-sm text-slate">
            {status
              ? "Nothing needs attention. Every active variant is above the low stock threshold."
              : "No variants match."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Variant</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {variants.map((v) => (
                <TableRow key={v.id} className={cn(!v.isActive && "opacity-60")}>
                  <TableCell>
                    <Link
                      href={`/admin/products/${v.product.id}`}
                      className="text-ivory hover:underline"
                    >
                      {v.product.name}
                    </Link>
                    {v.product.status !== "ACTIVE" && (
                      <span className="ml-2 text-xs text-slate">
                        {v.product.status === "DRAFT" ? "Draft" : "Archived"}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-slate">
                    {v.name}
                    {!v.isActive && <span className="ml-1 text-xs">(inactive)</span>}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{v.sku}</TableCell>
                  <TableCell className="text-right font-mono text-base">{v.stock}</TableCell>
                  <TableCell>
                    <StockBadge status={stockStatus(v.stock, threshold)} units={v.stock} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <StockAdjuster
                        variantId={v.id}
                        label={`${v.product.name}, ${v.name}`}
                        stock={v.stock}
                      />
                      <MovementHistory
                        variantId={v.id}
                        label={`${v.product.name}, ${v.name}`}
                        sku={v.sku}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        basePath="/admin/inventory"
        params={sp}
      />
    </>
  );
}
