"use server";

import { updateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import {
  fail,
  invalid,
  ok,
  uniqueViolation,
  type ActionResult,
  type FieldErrors,
} from "@/lib/action-result";
import { requireAdmin } from "@/lib/auth";
import { tags } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { specsSchemaFor } from "@/lib/specs";
import { storage } from "@/lib/storage";
import { id as idSchema } from "@/schemas/common";
import { newProductSchema, productSchema } from "@/schemas/product";
import { logger } from "@/lib/logger";
import { table } from "@/server/sql";

function expireProductTags(productId: string, categoryIds: (string | null | undefined)[]) {
  updateTag(tags.product(productId));
  updateTag(tags.products);
  for (const c of new Set(categoryIds.filter(Boolean) as string[])) updateTag(tags.category(c));
  updateTag(tags.sitemap);
}

async function removeStoredFiles(keys: string[]) {
  await Promise.all(
    keys.map((k) =>
      storage()
        .delete(k)
        .catch((e) => logger.warn("storage delete failed", { key: k, error: e })),
    ),
  );
}

async function uniqueSlug(base: string): Promise<string> {
  const root = base || "product";
  for (let n = 1; n < 100; n++) {
    const candidate = n === 1 ? root : `${root}-${n}`;
    const taken = await db.product.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!taken) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

/** Creates a Draft product, then the editor fills in the rest. */
export async function createProduct(input: unknown): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();
  const parsed = newProductSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const category = await db.category.findUnique({
    where: { id: parsed.data.categoryId },
    select: { id: true },
  });
  if (!category) return fail("Pick a category.", { categoryId: "Pick a category." });

  const product = await db.product.create({
    data: {
      name: parsed.data.name,
      slug: await uniqueSlug(slugify(parsed.data.name)),
      type: parsed.data.type,
      categoryId: category.id,
      status: "DRAFT",
      description: "",
      variantLabel:
        parsed.data.type === "SWITCH"
          ? "Pack size"
          : parsed.data.type === "KEYCAP"
            ? "Kit"
            : "Option",
      variantAxis: parsed.data.type === "ACCESSORY" ? null : "SIZE", // pack size or kit size
      specs: parsed.data.type === "ACCESSORY" ? { custom: [] } : {},
    },
    select: { id: true },
  });
  expireProductTags(product.id, [category.id]);
  return ok(
    { id: product.id },
    "Draft created. Add images, variants and specs, then make it active.",
  );
}

/** Saves every tab of the product editor in one transaction (Requirement 15.2–15.13). */
export async function saveProduct(
  productId: string,
  input: unknown,
): Promise<ActionResult<{ notes: string[] }>> {
  const admin = await requireAdmin();
  if (!idSchema.safeParse(productId).success) return fail("Product not found.");

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const p = parsed.data;

  const existing = await db.product.findUnique({
    where: { id: productId },
    select: {
      categoryId: true,
      publishedAt: true,
      images: { select: { id: true, storageKey: true } },
      variants: { select: { id: true } },
    },
  });
  if (!existing) return fail("Product not found. It may have been deleted.");

  const category = await db.category.findUnique({
    where: { id: p.categoryId },
    select: { id: true },
  });
  if (!category) return fail("Pick a category.", { categoryId: "Pick a category." });

  // Ids sent by the client must belong to this product.
  const variantIds = new Set(existing.variants.map((v) => v.id));
  const imageIds = new Set(existing.images.map((i) => i.id));
  if (
    p.variants.some((v) => v.id && !variantIds.has(v.id)) ||
    p.images.some((i) => i.id && !imageIds.has(i.id))
  ) {
    return fail("This product changed in another tab. Reload and try again.");
  }

  // SKUs must be unique across all products (Requirement 15.6).
  const clashes = await db.productVariant.findMany({
    where: { sku: { in: p.variants.map((v) => v.sku) }, productId: { not: productId } },
    select: { sku: true, product: { select: { name: true } } },
  });
  if (clashes.length > 0) {
    const fe: FieldErrors = {};
    p.variants.forEach((v, i) => {
      const c = clashes.find((x) => x.sku === v.sku);
      if (c) fe[`variants.${i}.sku`] = `Already used by ${c.product.name}.`;
    });
    return fail("Some SKUs are already used by other products.", fe);
  }

  const keptVariantIds = new Set(p.variants.flatMap((v) => (v.id ? [v.id] : [])));
  const removedVariantIds = existing.variants
    .filter((v) => !keptVariantIds.has(v.id))
    .map((v) => v.id);
  // Decided inside the transaction, under a row lock, so an order placed meanwhile is respected.
  let toDeactivate: string[] = [];
  let toDelete: string[] = [];

  const keptImageIds = new Set(p.images.flatMap((i) => (i.id ? [i.id] : [])));
  const removedImages = existing.images.filter((i) => !keptImageIds.has(i.id));

  const activePrices = p.variants.filter((v) => v.isActive).map((v) => v.price);
  const specs = specsSchemaFor(p.type).parse(p.specs ?? {}) as Prisma.InputJsonValue;

  const data: Prisma.ProductUncheckedUpdateInput = {
    name: p.name,
    slug: p.slug,
    brand: p.brand,
    type: p.type,
    categoryId: category.id,
    status: p.status,
    isFeatured: p.isFeatured,
    isHero: p.isHero,
    shortDescription: p.shortDescription,
    description: p.description,
    switchType: p.type === "SWITCH" ? p.switchType : null,
    keycapProfile: p.type === "KEYCAP" ? p.keycapProfile : null,
    keycapMaterial: p.type === "KEYCAP" ? p.keycapMaterial : null,
    specs,
    variantLabel: p.variantLabel,
    variantAxis: p.variantAxis,
    priceFrom: activePrices.length ? Math.min(...activePrices) : null,
    publishedAt: existing.publishedAt ?? (p.status === "ACTIVE" ? new Date() : null),
    metaTitle: p.metaTitle,
    metaDescription: p.metaDescription,
    ogImageUrl: p.ogImageUrl,
  };

  try {
    await db.$transaction(async (tx) => {
      if (p.isHero) {
        await tx.product.updateMany({
          where: { isHero: true, id: { not: productId } },
          data: { isHero: false },
        });
      }
      await tx.product.update({ where: { id: productId }, data });

      // Lock the removed variants (order placement locks them too), then count their orders.
      if (removedVariantIds.length) {
        await tx.$queryRaw`SELECT "id" FROM ${table("ProductVariant")}
          WHERE "id" IN (${Prisma.join(removedVariantIds)}) ORDER BY "id" FOR UPDATE`;
        const ordered = await tx.orderItem.findMany({
          where: { variantId: { in: removedVariantIds } },
          select: { variantId: true },
          distinct: ["variantId"],
        });
        const orderedIds = new Set(ordered.map((o) => o.variantId));
        toDeactivate = removedVariantIds.filter((v) => orderedIds.has(v));
        toDelete = removedVariantIds.filter((v) => !orderedIds.has(v));
      }

      // Variants: delete first so a freed SKU can be reused in the same save.
      if (toDelete.length) await tx.productVariant.deleteMany({ where: { id: { in: toDelete } } });
      if (toDeactivate.length) {
        await tx.productVariant.updateMany({
          where: { id: { in: toDeactivate } },
          data: { isActive: false },
        });
      }
      for (const [position, v] of p.variants.entries()) {
        const common = {
          name: v.name,
          sku: v.sku,
          price: v.price,
          compareAtPrice: v.compareAtPrice,
          isActive: v.isActive,
          position,
        };
        if (v.id) {
          await tx.productVariant.update({ where: { id: v.id }, data: common });
        } else {
          const created = await tx.productVariant.create({
            data: { ...common, productId, stock: v.stock },
          });
          await tx.stockMovement.create({
            data: {
              variantId: created.id,
              delta: v.stock,
              stockAfter: v.stock,
              reason: "INITIAL",
              adminId: admin.id,
              note: "Variant created",
            },
          });
        }
      }

      // Images
      if (removedImages.length) {
        await tx.productImage.deleteMany({ where: { id: { in: removedImages.map((i) => i.id) } } });
      }
      for (const [position, img] of p.images.entries()) {
        if (img.id) {
          await tx.productImage.update({ where: { id: img.id }, data: { alt: img.alt, position } });
        } else {
          await tx.productImage.create({
            data: {
              productId,
              url: img.url,
              storageKey: img.key,
              alt: img.alt,
              width: img.width,
              height: img.height,
              position,
            },
          });
        }
      }
    });
  } catch (err) {
    const fields = uniqueViolation(err);
    if (fields) {
      if (fields.some((f) => f.includes("slug"))) {
        return fail("Another product already uses this URL slug.", {
          slug: "Another product already uses this slug.",
        });
      }
      if (fields.some((f) => f.includes("sku"))) {
        return fail(
          "Two variants can't share a SKU. If you swapped SKUs, save once with a temporary SKU first.",
        );
      }
      if (fields.some((f) => f.includes("isHero"))) {
        return fail(
          "Another product became the homepage hero at the same time. Reload and try again.",
        );
      }
    }
    throw err;
  }

  await removeStoredFiles(removedImages.map((i) => i.storageKey));
  expireProductTags(productId, [existing.categoryId, category.id]);

  const notes: string[] = [];
  if (toDeactivate.length) {
    notes.push(
      `${toDeactivate.length} ${toDeactivate.length === 1 ? "variant appears" : "variants appear"} in past orders, so ${
        toDeactivate.length === 1 ? "it was" : "they were"
      } deactivated instead of deleted.`,
    );
  }
  return ok({ notes }, "Product saved.");
}

/** Deletes a product, or archives it when it appears in orders (Requirement 15.11). */
export async function deleteProduct(
  productId: string,
): Promise<ActionResult<{ archived: boolean }>> {
  await requireAdmin();
  if (!idSchema.safeParse(productId).success) return fail("Product not found.");

  const product = await db.product.findUnique({
    where: { id: productId },
    select: { categoryId: true, images: { select: { storageKey: true } } },
  });
  if (!product) return fail("Product not found. It may have been deleted.");

  // Lock the variants (order placement locks them too) so an order can't slip in between
  // the count and the delete.
  const archived = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM ${table("ProductVariant")}
      WHERE "productId" = ${productId} ORDER BY "id" FOR UPDATE`;
    if ((await tx.orderItem.count({ where: { productId } })) > 0) {
      await tx.product.update({
        where: { id: productId },
        data: { status: "ARCHIVED", isHero: false, isFeatured: false },
      });
      return true;
    }
    await tx.product.delete({ where: { id: productId } });
    return false;
  });
  if (archived) {
    expireProductTags(productId, [product.categoryId]);
    return ok(
      { archived: true },
      "This product appears in past orders, so it was archived instead of deleted. It no longer shows on the storefront.",
    );
  }

  await removeStoredFiles(product.images.map((i) => i.storageKey));
  expireProductTags(productId, [product.categoryId]);
  return ok({ archived: false }, "Product deleted.");
}
