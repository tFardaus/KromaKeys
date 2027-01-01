import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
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
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatBDT } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Products" };

const PAGE_SIZE = 25;
const STATUSES = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;
const STATUS_LABEL = { DRAFT: "Draft", ACTIVE: "Active", ARCHIVED: "Archived" } as const;

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const status = STATUSES.find((s) => s === sp.status);
  const categoryId = typeof sp.category === "string" ? sp.category : undefined;
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));

  const where: Prisma.ProductWhereInput = {
    ...(status && { status }),
    ...(categoryId && { categoryId }),
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
      ],
    }),
  };

  const [products, total, categories] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        status: true,
        updatedAt: true,
        category: { select: { name: true } },
        images: { where: { position: 0 }, take: 1, select: { url: true, alt: true } },
        variants: { select: { price: true, stock: true, isActive: true } },
      },
    }),
    db.product.count({ where }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <>
      <PageHeader
        title="Products"
        description={`${total} ${total === 1 ? "product" : "products"}`}
        actions={
          <Button asChild size="lg">
            <Link href="/admin/products/new">
              <Plus aria-hidden />
              New product
            </Link>
          </Button>
        }
      />

      <form method="get" className="mb-4 flex flex-wrap items-end gap-2" role="search">
        <label className="grid flex-1 gap-1 text-sm sm:max-w-xs">
          <span className="text-slate">Search name or SKU</span>
          <Input
            name="q"
            defaultValue={q}
            placeholder="e.g. Cream Yellow or AKK-V3"
            className="h-9"
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-slate">Status</span>
          <select
            name="status"
            defaultValue={status ?? ""}
            className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
          >
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-slate">Category</span>
          <select
            name="category"
            defaultValue={categoryId ?? ""}
            className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
          >
            <option value="">All</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline" className="h-9">
          Apply
        </Button>
      </form>

      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        {products.length === 0 ? (
          <p className="p-6 text-sm text-slate">
            {q || status || categoryId
              ? "No products match these filters."
              : "No products yet. Create your first product."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">
                  <span className="sr-only">Image</span>
                </TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="hidden md:table-cell">Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead className="hidden lg:table-cell">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((p) => {
                const active = p.variants.filter((v) => v.isActive);
                const prices = active.map((v) => v.price);
                const min = prices.length ? Math.min(...prices) : null;
                const max = prices.length ? Math.max(...prices) : null;
                const stock = active.reduce((s, v) => s + v.stock, 0);
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      {p.images[0] ? (
                        <Image
                          src={p.images[0].url}
                          alt=""
                          width={40}
                          height={40}
                          className="size-10 rounded-md border border-line object-cover"
                        />
                      ) : (
                        <div
                          className="size-10 rounded-md border border-dashed border-line-strong"
                          aria-hidden
                        />
                      )}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/admin/products/${p.id}`}
                        className="font-medium text-ivory hover:underline"
                      >
                        {p.name}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden text-slate md:table-cell">
                      {p.category.name}
                    </TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "text-sm",
                          p.status === "ACTIVE"
                            ? "text-success"
                            : p.status === "DRAFT"
                              ? "text-warning"
                              : "text-slate",
                        )}
                      >
                        {STATUS_LABEL[p.status]}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono whitespace-nowrap">
                      {min === null
                        ? "—"
                        : min === max
                          ? formatBDT(min)
                          : `${formatBDT(min)}–${formatBDT(max!)}`}
                    </TableCell>
                    <TableCell className={cn("text-right font-mono", stock === 0 && "text-danger")}>
                      {stock}
                    </TableCell>
                    <TableCell className="hidden text-slate lg:table-cell">
                      {formatDate(p.updatedAt)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        basePath="/admin/products"
        params={sp}
      />
    </>
  );
}
