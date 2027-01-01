import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { NewProductForm } from "./new-product-form";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireAdmin();
  const categories = await db.category.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });
  return (
    <>
      <PageHeader
        title="New product"
        description="Start with the basics. The product stays a draft until you make it active."
        back={{ href: "/admin/products", label: "Products" }}
      />
      {categories.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface p-6 text-sm text-slate">
          Create a category first. Every product belongs to one.
        </p>
      ) : (
        <NewProductForm categories={categories} />
      )}
    </>
  );
}
