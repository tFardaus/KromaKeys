import "server-only";
import { db } from "@/lib/db";

/**
 * Fast existence check for /product/<slug> and /category/<slug>, used by the proxy so unknown
 * slugs get a real HTTP 404 before the static shell starts streaming (Requirement 20.7;
 * Next docs "loading.js › Status codes"). Known slugs live in memory for a short time; a miss
 * is re-checked against the database, so newly published items are never turned away.
 */

const TTL_MS = 60_000;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type Kind = "product" | "category";
const cache: Record<Kind, { slugs: Set<string>; loadedAt: number; loading?: Promise<void> }> = {
  product: { slugs: new Set(), loadedAt: 0 },
  category: { slugs: new Set(), loadedAt: 0 },
};

const publishedProduct = {
  status: "ACTIVE",
  category: { isActive: true },
  variants: { some: { isActive: true } },
} as const;

async function load(kind: Kind) {
  const rows =
    kind === "product"
      ? await db.product.findMany({ where: publishedProduct, select: { slug: true } })
      : await db.category.findMany({ where: { isActive: true }, select: { slug: true } });
  cache[kind] = { slugs: new Set(rows.map((r) => r.slug)), loadedAt: Date.now() };
}

async function lookupOne(kind: Kind, slug: string): Promise<boolean> {
  const row =
    kind === "product"
      ? await db.product.findFirst({ where: { ...publishedProduct, slug }, select: { id: true } })
      : await db.category.findFirst({ where: { slug, isActive: true }, select: { id: true } });
  return row !== null;
}

export async function slugExists(kind: Kind, slug: string): Promise<boolean> {
  if (slug.length > 80 || !SLUG.test(slug)) return false;
  const entry = cache[kind];
  if (Date.now() - entry.loadedAt > TTL_MS) {
    entry.loading ??= load(kind).finally(() => {
      cache[kind].loading = undefined;
    });
    await entry.loading;
  }
  if (cache[kind].slugs.has(slug)) return true;
  const found = await lookupOne(kind, slug);
  if (found) cache[kind].slugs.add(slug);
  return found;
}
