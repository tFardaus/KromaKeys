import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { tags } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { categoryPath, productPath, absolute } from "@/lib/seo/urls";
import { absoluteUrl } from "@/lib/site";

/**
 * /sitemap.xml (Requirement 23.1–23.5): static pages, active categories and published
 * products with lastmod from each record and the primary image. Expired by the `sitemap`
 * tag on admin edits, with a 1-hour backstop (`hours` profile revalidates hourly).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.sitemap, tags.products, tags.categories);

  const [categories, products] = await Promise.all([
    db.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, updatedAt: true },
    }),
    db.product.findMany({
      where: {
        status: "ACTIVE",
        category: { isActive: true },
        variants: { some: { isActive: true } },
      },
      orderBy: { publishedAt: "desc" },
      select: {
        slug: true,
        updatedAt: true,
        images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
      },
    }),
  ]);

  // Static pages carry no lastmod: a build timestamp would claim changes that didn't happen.
  const staticPages: MetadataRoute.Sitemap = ["/", "/shop", "/about", "/track-order"].map(
    (path) => ({
      url: absoluteUrl(path),
    }),
  );

  return [
    ...staticPages,
    ...categories.map((c) => ({
      url: absoluteUrl(categoryPath(c.slug)),
      lastModified: c.updatedAt,
    })),
    ...products.map((p) => ({
      url: absoluteUrl(productPath(p.slug)),
      lastModified: p.updatedAt,
      ...(p.images[0] ? { images: [absolute(p.images[0].url)] } : {}),
    })),
  ];
}
