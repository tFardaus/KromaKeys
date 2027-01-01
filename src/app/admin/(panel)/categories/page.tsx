import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireAdmin();
  const categories = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      isActive: true,
      sortOrder: true,
      _count: { select: { products: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Categories"
        description="Groups shown in the storefront navigation, each with its own page."
        actions={
          <Button asChild size="lg">
            <Link href="/admin/categories/new">
              <Plus aria-hidden />
              New category
            </Link>
          </Button>
        }
      />
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        {categories.length === 0 ? (
          <p className="p-6 text-sm text-slate">
            No categories yet. Create one to start adding products.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>URL</TableHead>
                <TableHead className="text-right">Products</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Order</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link
                      href={`/admin/categories/${c.id}`}
                      className="font-medium text-ivory hover:underline"
                    >
                      {c.name}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate">/category/{c.slug}</TableCell>
                  <TableCell className="text-right font-mono">{c._count.products}</TableCell>
                  <TableCell>
                    <span className={c.isActive ? "text-success" : "text-slate"}>
                      {c.isActive ? "Visible" : "Hidden"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-slate">{c.sortOrder}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </>
  );
}
