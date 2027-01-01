"use server";

import { updateTag } from "next/cache";
import { fail, invalid, ok, uniqueViolation, type ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/lib/auth";
import { tags } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import { id as idSchema } from "@/schemas/common";
import { categorySchema } from "@/schemas/category";
import { logger } from "@/lib/logger";

function expireCategoryTags(categoryId: string) {
  updateTag(tags.category(categoryId));
  updateTag(tags.categories);
  updateTag(tags.products);
  updateTag(tags.sitemap);
}

async function removeStoredFile(key: string | null | undefined) {
  if (!key) return;
  await storage()
    .delete(key)
    .catch((e) => logger.warn("storage delete failed", { key, error: e }));
}

/** Create (id = null) or update a Category (Requirement 14.1–14.2, 14.5). */
export async function saveCategory(
  categoryId: string | null,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();
  if (categoryId !== null && !idSchema.safeParse(categoryId).success)
    return fail("Category not found.");

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { banner, ...fields } = parsed.data;

  const data = {
    ...fields,
    bannerUrl: banner?.url ?? null,
    bannerKey: banner?.key ?? null,
    bannerAlt: banner?.alt ?? null,
    bannerWidth: banner?.width ?? null,
    bannerHeight: banner?.height ?? null,
  };

  try {
    if (categoryId === null) {
      const created = await db.category.create({ data, select: { id: true } });
      expireCategoryTags(created.id);
      return ok({ id: created.id }, "Category created.");
    }

    const previous = await db.category.findUnique({
      where: { id: categoryId },
      select: { bannerKey: true },
    });
    if (!previous) return fail("Category not found. It may have been deleted.");

    await db.category.update({ where: { id: categoryId }, data });
    if (previous.bannerKey && previous.bannerKey !== data.bannerKey) {
      await removeStoredFile(previous.bannerKey);
    }
    expireCategoryTags(categoryId);
    return ok({ id: categoryId }, "Category saved.");
  } catch (err) {
    if (uniqueViolation(err)) {
      return fail("Another category already uses this URL slug.", {
        slug: "Another category already uses this slug. Pick a different one.",
      });
    }
    throw err;
  }
}

/** Blocked while the Category still has Products (Requirement 14.3). */
export async function deleteCategory(categoryId: string): Promise<ActionResult> {
  await requireAdmin();
  if (!idSchema.safeParse(categoryId).success) return fail("Category not found.");

  const category = await db.category.findUnique({
    where: { id: categoryId },
    select: { bannerKey: true, _count: { select: { products: true } } },
  });
  if (!category) return fail("Category not found. It may have been deleted.");

  const count = category._count.products;
  if (count > 0) {
    return fail(
      `This category has ${count} ${count === 1 ? "product" : "products"}. Move ${
        count === 1 ? "it" : "them"
      } to another category before deleting.`,
    );
  }

  await db.category.delete({ where: { id: categoryId } });
  await removeStoredFile(category.bannerKey);
  expireCategoryTags(categoryId);
  return ok(undefined, "Category deleted.");
}
