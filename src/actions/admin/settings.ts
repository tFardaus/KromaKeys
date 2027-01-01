"use server";

import { updateTag } from "next/cache";
import { fail, invalid, ok, uniqueViolation, type ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/lib/auth";
import { tags } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { deliveryZonesSchema, storeSettingsSchema } from "@/schemas/settings";

/** Announcement bar, contact details, socials, low stock threshold (Requirement 19.3–19.4). */
export async function saveStoreSettings(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = storeSettingsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  await db.storeSettings.upsert({
    where: { id: 1 },
    update: parsed.data,
    create: { id: 1, ...parsed.data },
  });
  updateTag(tags.settings);
  // Stock badges on the storefront depend on the threshold.
  updateTag(tags.products);
  return ok(undefined, "Store settings saved.");
}

/** Replaces the delivery zone list: edits, reorders, adds, deactivates (Requirement 19.1). */
export async function saveDeliveryZones(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = deliveryZonesSchema.safeParse(input);
  if (!parsed.success) {
    const res = invalid(parsed.error);
    // Prefix paths so the form can map them: "zones.0.name"
    if (!res.ok && res.fieldErrors) {
      res.fieldErrors = Object.fromEntries(
        Object.entries(res.fieldErrors).map(([k, v]) => [`zones.${k}`, v]),
      );
    }
    return res;
  }

  const existing = await db.deliveryZone.findMany({ select: { id: true } });
  const known = new Set(existing.map((z) => z.id));
  if (parsed.data.some((z) => z.id && !known.has(z.id))) {
    return fail("Delivery zones changed in another tab. Reload and try again.");
  }
  // Zones are never deleted (orders keep a snapshot, but the link stays useful); omitted ones are deactivated.
  const kept = new Set(parsed.data.flatMap((z) => (z.id ? [z.id] : [])));
  const omitted = existing.filter((z) => !kept.has(z.id)).map((z) => z.id);

  try {
    await db.$transaction(async (tx) => {
      if (omitted.length)
        await tx.deliveryZone.updateMany({
          where: { id: { in: omitted } },
          data: { isActive: false },
        });
      for (const [sortOrder, z] of parsed.data.entries()) {
        const data = {
          name: z.name,
          fee: z.fee,
          estimate: z.estimate,
          isActive: z.isActive,
          sortOrder,
        };
        if (z.id) await tx.deliveryZone.update({ where: { id: z.id }, data });
        else await tx.deliveryZone.create({ data });
      }
    });
  } catch (err) {
    if (uniqueViolation(err))
      return fail("A deactivated zone already uses one of these names. Reuse it instead.");
    throw err;
  }

  updateTag(tags.zones);
  return ok(undefined, "Delivery zones saved.");
}
