import { z } from "zod";
import { bdt, id, optionalText, requiredText } from "./common";

const socialUrl = (host: RegExp, label: string) =>
  z
    .string()
    .trim()
    .max(300)
    .refine((v) => {
      if (v === "") return true;
      try {
        const u = new URL(v);
        return u.protocol === "https:" && host.test(u.hostname);
      } catch {
        return false;
      }
    }, `Use your full ${label} link (https://…).`)
    .transform((v) => (v === "" ? null : v));

export const storeSettingsSchema = z
  .object({
    announcementEnabled: z.boolean(),
    announcementText: optionalText(160),
    contactPhone: optionalText(30),
    contactEmail: z
      .string()
      .trim()
      .max(254)
      .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address.")
      .transform((v) => (v === "" ? null : v.toLowerCase())),
    contactAddress: optionalText(300),
    facebookUrl: socialUrl(/(^|\.)facebook\.com$/, "Facebook"),
    instagramUrl: socialUrl(/(^|\.)instagram\.com$/, "Instagram"),
    youtubeUrl: socialUrl(/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"),
    discordUrl: socialUrl(/(^|\.)(discord\.gg|discord\.com)$/, "Discord"),
    lowStockThreshold: z.coerce
      .number({ error: "Enter a number." })
      .int("Use a whole number.")
      .min(0, "Use 0 or more.")
      .max(1000, "Use 1000 or less."),
  })
  .superRefine((s, ctx) => {
    if (s.announcementEnabled && !s.announcementText) {
      ctx.addIssue({
        code: "custom",
        path: ["announcementText"],
        message: "Write the announcement, or turn the bar off.",
      });
    }
  });

export const deliveryZoneSchema = z.object({
  id: id.optional(),
  name: requiredText("Zone name", 2, 60),
  fee: bdt("Fee"),
  estimate: optionalText(40),
  isActive: z.boolean(),
});

export const deliveryZonesSchema = z
  .array(deliveryZoneSchema)
  .max(20, "Up to 20 delivery zones.")
  .superRefine((zones, ctx) => {
    const seen = new Set<string>();
    zones.forEach((z, i) => {
      const key = z.name.toLowerCase();
      if (seen.has(key))
        ctx.addIssue({
          code: "custom",
          path: [i, "name"],
          message: "Two zones can't share a name.",
        });
      seen.add(key);
    });
  });
