import { z } from "zod";

z.config({ jitless: true }); // see src/lib/specs.ts
import { isValidSlug } from "@/lib/slug";

/** Empty strings from forms become null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const requiredText = (label: string, min: number, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, min <= 1 ? `${label} is required.` : `${label} needs at least ${min} characters.`)
    .max(max, `Keep ${label.toLowerCase()} under ${max} characters.`);

export const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .refine(isValidSlug, "Use lowercase letters, numbers and single hyphens, like pbt-cherry-set.");

export const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(https:\/\/|\/)/.test(v), "Use a full https:// link.")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null);

/** Whole BDT amounts only (Requirement 27.6). */
export const bdt = (label: string) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number of taka.`)
    .min(0, `${label} can't be negative.`)
    .max(10_000_000, `${label} looks too large.`);

export const id = z.string().regex(/^[a-z0-9]{8,40}$/, "Invalid id.");

/** Meta fields: stored limits are generous; the editor recommends 60/155. */
export const seoFields = {
  metaTitle: optionalText(120),
  metaDescription: optionalText(320),
  ogImageUrl: optionalUrl,
};
