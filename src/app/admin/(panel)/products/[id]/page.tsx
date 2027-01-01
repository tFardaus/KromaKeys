import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { site } from "@/lib/site";
import { parseSpecs } from "@/lib/specs";
import type { EditorValues } from "./editor-types";
import { ProductEditor } from "./product-editor";
import { specsToFields } from "./specs-config";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const { id } = await params;

  const [p, categories] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: { position: "asc" } },
        variants: {
          orderBy: { position: "asc" },
          include: { _count: { select: { orderItems: true } } },
        },
      },
    }),
    db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!p) notFound();

  const accessory = p.type === "ACCESSORY" ? parseSpecs("ACCESSORY", p.specs) : null;
  const specs =
    p.type === "SWITCH"
      ? parseSpecs("SWITCH", p.specs)
      : p.type === "KEYCAP"
        ? parseSpecs("KEYCAP", p.specs)
        : {};

  const initial: EditorValues = {
    name: p.name,
    slug: p.slug,
    brand: p.brand,
    type: p.type,
    categoryId: p.categoryId,
    status: p.status,
    isFeatured: p.isFeatured,
    isHero: p.isHero,
    shortDescription: p.shortDescription ?? "",
    description: p.description,
    switchType: p.switchType,
    keycapProfile: p.keycapProfile,
    keycapMaterial: p.keycapMaterial,
    specFields: specsToFields(specs as Record<string, unknown>),
    customSpecs: (accessory?.custom ?? []).map((c, i) => ({ uid: `c${i}`, ...c })),
    variantLabel: p.variantLabel,
    variantAxis: p.variantAxis,
    images: p.images.map((img) => ({
      id: img.id,
      uid: img.id,
      url: img.url,
      key: img.storageKey,
      width: img.width,
      height: img.height,
      alt: img.alt,
    })),
    variants: p.variants.map((v) => ({
      id: v.id,
      uid: v.id,
      name: v.name,
      sku: v.sku,
      price: String(v.price),
      compareAtPrice: v.compareAtPrice === null ? "" : String(v.compareAtPrice),
      stock: String(v.stock),
      isActive: v.isActive,
      orderCount: v._count.orderItems,
    })),
    metaTitle: p.metaTitle ?? "",
    metaDescription: p.metaDescription ?? "",
    ogImageUrl: p.ogImageUrl ?? "",
  };

  const statusLabel = { DRAFT: "Draft", ACTIVE: "Active", ARCHIVED: "Archived" }[p.status];

  return (
    <>
      <PageHeader
        title={p.name}
        description={`${statusLabel} · Last updated ${p.updatedAt.toLocaleDateString("en-GB", { timeZone: site.timeZone })}`}
        back={{ href: "/admin/products", label: "Products" }}
      />
      <ProductEditor
        key={p.updatedAt.toISOString()}
        productId={p.id}
        initial={initial}
        publishedSlug={p.status === "ACTIVE" ? p.slug : null}
        categories={categories}
        host={site.url.replace(/^https?:\/\//, "")}
      />
    </>
  );
}
