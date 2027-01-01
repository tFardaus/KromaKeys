import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { site } from "@/lib/site";
import { CategoryForm } from "../category-form";

export const metadata: Metadata = { title: "Edit category" };

export default async function EditCategoryPage({ params }: PageProps<"/admin/categories/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const c = await db.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });
  if (!c) notFound();

  return (
    <>
      <PageHeader title={c.name} back={{ href: "/admin/categories", label: "Categories" }} />
      <CategoryForm
        categoryId={c.id}
        productCount={c._count.products}
        host={site.url.replace(/^https?:\/\//, "")}
        initial={{
          name: c.name,
          slug: c.slug,
          description: c.description ?? "",
          sortOrder: c.sortOrder,
          isActive: c.isActive,
          banner:
            c.bannerUrl && c.bannerKey && c.bannerWidth && c.bannerHeight
              ? {
                  url: c.bannerUrl,
                  key: c.bannerKey,
                  width: c.bannerWidth,
                  height: c.bannerHeight,
                  alt: c.bannerAlt ?? "",
                }
              : null,
          metaTitle: c.metaTitle ?? "",
          metaDescription: c.metaDescription ?? "",
          ogImageUrl: c.ogImageUrl ?? "",
        }}
      />
    </>
  );
}
