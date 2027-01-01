import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { tags } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { DEFAULT_LOW_STOCK_THRESHOLD } from "@/lib/stock";
import { PAGE_SIZE, type CatalogQuery } from "./params";

/**
 * Cached storefront reads (design.md "Rendering modes", "Cache invalidation matrix").
 * Admin actions expire these tags with updateTag; orders with revalidateTag(tag, "max").
 * Everything returned is plain, serializable data.
 */

export type ImageData = { url: string; alt: string; width: number; height: number };

export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  type: "SWITCH" | "KEYCAP" | "ACCESSORY";
  switchType: "LINEAR" | "TACTILE" | "CLICKY" | null;
  keycapProfile: "CHERRY" | "MOA" | "XDA" | "OEM" | null;
  keycapMaterial: "PBT" | "ABS" | null;
  actuationForceG: number | null;
  /** Lowest active variant price */
  price: number;
  /** Compare-at of the cheapest variant, when higher than its price */
  compareAtPrice: number | null;
  /** Active variants don't all share one price */
  hasPriceRange: boolean;
  /** Sum of stock over active variants */
  totalStock: number;
  /** Highest single-variant stock, for the per-variant Low Stock rule */
  maxVariantStock: number;
  image: ImageData | null;
};

export type VariantData = {
  id: string;
  name: string;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
};

export type ProductDetail = ProductCardData & {
  shortDescription: string | null;
  description: string;
  specs: unknown;
  variantLabel: string;
  variantAxis: "SIZE" | "COLOR" | "PATTERN" | "MATERIAL" | null;
  metaTitle: string | null;
  metaDescription: string | null;
  ogImageUrl: string | null;
  images: ImageData[];
  variants: VariantData[];
  category: { id: string; name: string; slug: string };
  updatedAt: string;
};

export type CategoryData = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  banner: ImageData | null;
  metaTitle: string | null;
  metaDescription: string | null;
  ogImageUrl: string | null;
  productCount: number;
};

/** Published Product: Active, with at least one active variant, in an active category. */
const published = {
  status: "ACTIVE",
  category: { isActive: true },
  variants: { some: { isActive: true } },
} satisfies Prisma.ProductWhereInput;

const cardSelect = {
  id: true,
  slug: true,
  name: true,
  brand: true,
  type: true,
  switchType: true,
  keycapProfile: true,
  keycapMaterial: true,
  specs: true,
  images: {
    orderBy: { position: "asc" },
    take: 1,
    select: { url: true, alt: true, width: true, height: true },
  },
  variants: {
    where: { isActive: true },
    orderBy: { position: "asc" },
    select: { id: true, name: true, sku: true, price: true, compareAtPrice: true, stock: true },
  },
} satisfies Prisma.ProductSelect;

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

function actuation(specs: unknown): number | null {
  const v = (specs as { actuationForceG?: unknown } | null)?.actuationForceG;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function toCard(p: CardRow): ProductCardData {
  const cheapest = p.variants.reduce((a, b) => (b.price < a.price ? b : a), p.variants[0]!);
  const prices = new Set(p.variants.map((v) => v.price));
  const compare = cheapest.compareAtPrice;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    type: p.type,
    switchType: p.switchType,
    keycapProfile: p.keycapProfile,
    keycapMaterial: p.keycapMaterial,
    actuationForceG: p.type === "SWITCH" ? actuation(p.specs) : null,
    price: cheapest.price,
    compareAtPrice: compare !== null && compare > cheapest.price ? compare : null,
    hasPriceRange: prices.size > 1,
    totalStock: p.variants.reduce((s, v) => s + Math.max(0, v.stock), 0),
    maxVariantStock: Math.max(0, ...p.variants.map((v) => v.stock)),
    image: p.images[0] ?? null,
  };
}

// ----------------------------------------------------------------- Settings

export type StoreSettingsData = {
  storeName: string;
  announcement: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  contactAddress: string | null;
  social: { label: string; url: string }[];
  lowStockThreshold: number;
};

export async function getSettings(): Promise<StoreSettingsData> {
  "use cache";
  cacheLife("days");
  cacheTag(tags.settings);

  const s = await db.storeSettings.findUnique({ where: { id: 1 } });
  const social = [
    { label: "Facebook", url: s?.facebookUrl },
    { label: "Instagram", url: s?.instagramUrl },
    { label: "YouTube", url: s?.youtubeUrl },
    { label: "Discord", url: s?.discordUrl },
  ].filter((x): x is { label: string; url: string } => Boolean(x.url));
  return {
    storeName: s?.storeName ?? "KromaKeys",
    announcement:
      s?.announcementEnabled && s.announcementText?.trim() ? s.announcementText.trim() : null,
    contactPhone: s?.contactPhone || null,
    contactEmail: s?.contactEmail || null,
    contactAddress: s?.contactAddress || null,
    social,
    lowStockThreshold: s?.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD,
  };
}

export type ZoneData = { id: string; name: string; fee: number; estimate: string | null };

export async function getActiveZones(): Promise<ZoneData[]> {
  "use cache";
  cacheLife("days");
  cacheTag(tags.zones);
  return db.deliveryZone.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, fee: true, estimate: true },
  });
}

// --------------------------------------------------------------- Categories

export type NavCategory = { id: string; name: string; slug: string };

export async function getNavCategories(): Promise<NavCategory[]> {
  "use cache";
  cacheLife("days");
  cacheTag(tags.categories);
  return db.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, slug: true },
  });
}

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  bannerUrl: true,
  bannerAlt: true,
  bannerWidth: true,
  bannerHeight: true,
  metaTitle: true,
  metaDescription: true,
  ogImageUrl: true,
  _count: {
    select: { products: { where: { status: "ACTIVE", variants: { some: { isActive: true } } } } },
  },
} satisfies Prisma.CategorySelect;

function toCategory(c: Prisma.CategoryGetPayload<{ select: typeof categorySelect }>): CategoryData {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    banner:
      c.bannerUrl && c.bannerWidth && c.bannerHeight
        ? { url: c.bannerUrl, alt: c.bannerAlt ?? "", width: c.bannerWidth, height: c.bannerHeight }
        : null,
    metaTitle: c.metaTitle,
    metaDescription: c.metaDescription,
    ogImageUrl: c.ogImageUrl,
    productCount: c._count.products,
  };
}

export async function getCategories(): Promise<CategoryData[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.categories, tags.products);
  const rows = await db.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: categorySelect,
  });
  return rows.map(toCategory);
}

/** Active category by slug, or null (the page responds 404). */
export async function getCategoryBySlug(slug: string): Promise<CategoryData | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.categories, tags.products);
  const c = await db.category.findFirst({
    where: { slug, isActive: true },
    select: categorySelect,
  });
  if (!c) return null;
  cacheTag(tags.category(c.id));
  return toCategory(c);
}

export async function getActiveCategorySlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.categories);
  const rows = await db.category.findMany({ where: { isActive: true }, select: { slug: true } });
  return rows.map((r) => r.slug);
}

// ------------------------------------------------------------------ Catalog

export type Facets = {
  switchTypes: NonNullable<ProductCardData["switchType"]>[];
  profiles: NonNullable<ProductCardData["keycapProfile"]>[];
  materials: NonNullable<ProductCardData["keycapMaterial"]>[];
  priceMin: number | null;
  priceMax: number | null;
};

export type CatalogPage = {
  items: ProductCardData[];
  total: number;
  page: number;
  pageCount: number;
  facets: Facets;
};

function catalogWhere(q: CatalogQuery, categorySlug?: string): Prisma.ProductWhereInput {
  // Attribute filters only apply to products of the matching type (design.md "Catalog query"):
  // picking a switch type narrows to switches; picking a profile or material narrows to keycaps.
  const and: Prisma.ProductWhereInput[] = [];
  if (q.switchTypes.length) and.push({ switchType: { in: q.switchTypes } });
  if (q.profiles.length) and.push({ keycapProfile: { in: q.profiles } });
  if (q.materials.length) and.push({ keycapMaterial: { in: q.materials } });
  return {
    ...published,
    category: { isActive: true, ...(categorySlug ? { slug: categorySlug } : {}) },
    priceFrom: { not: null, gte: q.priceMin, lte: q.priceMax },
    variants: q.inStock
      ? { some: { isActive: true, stock: { gt: 0 } } }
      : { some: { isActive: true } },
    AND: and,
  };
}

function orderBy(sort: CatalogQuery["sort"]): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price-asc":
      return [{ priceFrom: "asc" }, { id: "asc" }];
    case "price-desc":
      return [{ priceFrom: "desc" }, { id: "desc" }];
    default:
      return [{ publishedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }];
  }
}

/** One page of the catalog. `categorySlug` is the /category/[slug] scope (or ?category= on /shop). */
export async function getCatalogPage(q: CatalogQuery, scopeSlug?: string): Promise<CatalogPage> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.products, tags.categories);

  const slug = scopeSlug ?? q.categorySlug;
  const where = catalogWhere(q, slug);
  const scope: Prisma.ProductWhereInput = {
    ...published,
    category: { isActive: true, ...(slug ? { slug } : {}) },
  };

  const [total, rows, facetRows, priceRange] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: orderBy(q.sort),
      skip: (q.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: cardSelect,
    }),
    // Facet options: only values that exist in the current scope (design.md).
    db.product.findMany({
      where: scope,
      select: { switchType: true, keycapProfile: true, keycapMaterial: true },
      distinct: ["switchType", "keycapProfile", "keycapMaterial"],
    }),
    db.product.aggregate({ where: scope, _min: { priceFrom: true }, _max: { priceFrom: true } }),
  ]);

  const uniq = <T>(xs: (T | null)[], order: readonly T[]) => order.filter((o) => xs.includes(o));
  return {
    items: rows.map(toCard),
    total,
    page: q.page,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    facets: {
      switchTypes: uniq(
        facetRows.map((r) => r.switchType),
        ["LINEAR", "TACTILE", "CLICKY"] as const,
      ),
      profiles: uniq(
        facetRows.map((r) => r.keycapProfile),
        ["CHERRY", "MOA", "XDA", "OEM"] as const,
      ),
      materials: uniq(
        facetRows.map((r) => r.keycapMaterial),
        ["PBT", "ABS"] as const,
      ),
      priceMin: priceRange._min.priceFrom,
      priceMax: priceRange._max.priceFrom,
    },
  };
}

// ----------------------------------------------------------------- Products

const detailSelect = {
  ...cardSelect,
  shortDescription: true,
  description: true,
  variantLabel: true,
  variantAxis: true,
  metaTitle: true,
  metaDescription: true,
  ogImageUrl: true,
  updatedAt: true,
  images: {
    orderBy: { position: "asc" },
    select: { url: true, alt: true, width: true, height: true },
  },
  category: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.ProductSelect;

type DetailRow = Prisma.ProductGetPayload<{ select: typeof detailSelect }>;

function toDetail(p: DetailRow): ProductDetail {
  return {
    ...toCard({ ...p, images: p.images.slice(0, 1) }),
    shortDescription: p.shortDescription,
    description: p.description,
    specs: p.specs,
    variantLabel: p.variantLabel,
    variantAxis: p.variantAxis,
    metaTitle: p.metaTitle,
    metaDescription: p.metaDescription,
    ogImageUrl: p.ogImageUrl,
    images: p.images,
    variants: p.variants,
    category: p.category,
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** Published product by slug, or null (the page responds 404). */
export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.products);
  const p = await db.product.findFirst({ where: { ...published, slug }, select: detailSelect });
  if (!p) return null;
  cacheTag(tags.product(p.id), tags.category(p.category.id));
  return toDetail(p);
}

export async function getActiveProductSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.products);
  const rows = await db.product.findMany({ where: published, select: { slug: true } });
  return rows.map((r) => r.slug);
}

/** Up to 4 other published products from the same category (Requirement 6.11). */
export async function getRelatedProducts(
  productId: string,
  categoryId: string,
): Promise<ProductCardData[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.products, tags.category(categoryId));
  const rows = await db.product.findMany({
    where: { ...published, categoryId, id: { not: productId } },
    orderBy: [{ isFeatured: "desc" }, { publishedAt: { sort: "desc", nulls: "last" } }],
    take: 4,
    select: cardSelect,
  });
  return rows.map(toCard);
}

// --------------------------------------------------------------------- Home

export type HomeData = {
  hero: ProductDetail | null;
  featured: ProductCardData[];
  newest: ProductCardData[];
  categories: CategoryData[];
};

export async function getHomeData(): Promise<HomeData> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.products, tags.categories);

  const [heroRow, featured, newest, categories] = await Promise.all([
    db.product.findFirst({ where: { ...published, isHero: true }, select: detailSelect }),
    db.product.findMany({
      where: { ...published, isFeatured: true, isHero: false },
      orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
      take: 8,
      select: cardSelect,
    }),
    db.product.findMany({
      where: { ...published, isHero: false },
      orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
      take: 8,
      select: cardSelect,
    }),
    getCategories(),
  ]);

  // Without a flagship, the newest published product leads the page.
  const hero =
    heroRow ??
    (await db.product.findFirst({
      where: published,
      orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
      select: detailSelect,
    }));
  if (hero) cacheTag(tags.product(hero.id));

  return {
    hero: hero ? toDetail(hero) : null,
    featured: featured.map(toCard),
    newest: newest.filter((p) => p.id !== hero?.id).map(toCard),
    categories,
  };
}
