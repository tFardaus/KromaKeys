import { z } from "zod";
import { specsSchemaFor } from "@/lib/specs";
import {
  id,
  optionalText,
  requiredText,
  seoFields,
  slugField,
  STORAGE_KEY_PATTERN,
  urlMatchesKey,
} from "./common";

export const PRODUCT_TYPES = ["SWITCH", "KEYCAP", "ACCESSORY"] as const;
export const PRODUCT_STATUSES = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;
export const SWITCH_TYPES = ["LINEAR", "TACTILE", "CLICKY"] as const;
export const KEYCAP_PROFILES = ["CHERRY", "MOA", "XDA", "OEM"] as const;
export const KEYCAP_MATERIALS = ["PBT", "ABS"] as const;
export const VARIANT_AXES = ["SIZE", "COLOR", "PATTERN", "MATERIAL"] as const;

export const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{1,39}$/;
export const MAX_IMAGES = 12;
export const MAX_VARIANTS = 30;

const price = z.coerce
  .number({ error: "Enter a price." })
  .int("Use a whole number of taka.")
  .positive("Price must be more than 0.")
  .max(10_000_000, "Price looks too large.");

export const imageInputSchema = z
  .object({
    id: id.optional(),
    url: z.string().min(1).max(500),
    key: z.string().regex(STORAGE_KEY_PATTERN, "Invalid image."),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    alt: z
      .string()
      .trim()
      .min(1, "Add alt text describing this image.")
      .max(200, "Keep alt text under 200 characters."),
  })
  .refine(urlMatchesKey, { message: "Invalid image.", path: ["url"] });

export const variantInputSchema = z.object({
  id: id.optional(),
  name: requiredText("Variant name", 1, 60),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(SKU_PATTERN, "Use 2–40 capital letters, numbers and hyphens, like AKK-V3CYP-70."),
  price,
  compareAtPrice: z
    .union([z.literal(""), z.null(), z.undefined(), z.coerce.number()])
    .transform((v) => (v === "" || v == null ? null : v))
    .pipe(z.number().int("Use a whole number of taka.").positive().max(10_000_000).nullable()),
  /** Only applied when the variant is new. Existing stock changes go through Inventory. */
  stock: z.coerce
    .number()
    .int("Stock must be a whole number.")
    .min(0, "Stock can't be negative.")
    .max(100_000),
  isActive: z.boolean(),
});

export const productSchema = z
  .object({
    name: requiredText("Name", 2, 120),
    slug: slugField,
    brand: requiredText("Brand", 1, 60),
    type: z.enum(PRODUCT_TYPES),
    categoryId: id,
    status: z.enum(PRODUCT_STATUSES),
    isFeatured: z.boolean(),
    isHero: z.boolean(),
    shortDescription: optionalText(300),
    description: z.string().trim().max(10_000, "Keep description under 10000 characters."),
    switchType: z.enum(SWITCH_TYPES).nullable(),
    keycapProfile: z.enum(KEYCAP_PROFILES).nullable(),
    keycapMaterial: z.enum(KEYCAP_MATERIALS).nullable(),
    specs: z.unknown(),
    variantLabel: requiredText("Variant label", 1, 30),
    variantAxis: z.enum(VARIANT_AXES).nullable(),
    images: z.array(imageInputSchema).max(MAX_IMAGES, `Up to ${MAX_IMAGES} images.`),
    variants: z
      .array(variantInputSchema)
      .min(1, "Add at least one variant.")
      .max(MAX_VARIANTS, `Up to ${MAX_VARIANTS} variants.`),
    ...seoFields,
  })
  .superRefine((p, ctx) => {
    // Type-specific filter attributes
    if (p.type === "SWITCH" && !p.switchType) {
      ctx.addIssue({ code: "custom", path: ["switchType"], message: "Pick a switch type." });
    }
    if (p.type === "KEYCAP") {
      if (!p.keycapProfile)
        ctx.addIssue({ code: "custom", path: ["keycapProfile"], message: "Pick a profile." });
      if (!p.keycapMaterial)
        ctx.addIssue({ code: "custom", path: ["keycapMaterial"], message: "Pick a material." });
    }

    // Specs per type
    const specs = specsSchemaFor(p.type).safeParse(p.specs ?? {});
    if (!specs.success) {
      for (const issue of specs.error.issues) {
        ctx.addIssue({
          code: "custom",
          path: ["specs", ...issue.path.map(String)],
          message: issue.message,
        });
      }
    }

    // Variants: unique SKUs, compare-at above price
    const seen = new Map<string, number>();
    p.variants.forEach((v, i) => {
      const prev = seen.get(v.sku);
      if (prev !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: ["variants", i, "sku"],
          message: `Same SKU as variant ${prev + 1}.`,
        });
      } else seen.set(v.sku, i);
      if (v.compareAtPrice !== null && v.compareAtPrice <= v.price) {
        ctx.addIssue({
          code: "custom",
          path: ["variants", i, "compareAtPrice"],
          message: "Compare-at price must be higher than the price.",
        });
      }
    });

    // Publishing rules (Requirement 15.10)
    if (p.status === "ACTIVE") {
      if (p.description.length < 20) {
        ctx.addIssue({
          code: "custom",
          path: ["description"],
          message: "Description needs at least 20 characters before this product can be active.",
        });
      }
      if (p.images.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["images"],
          message: "Add at least one image before making this product active.",
        });
      }
      if (!p.variants.some((v) => v.isActive)) {
        ctx.addIssue({
          code: "custom",
          path: ["variants"],
          message: "Keep at least one variant active before making this product active.",
        });
      }
    }
  });

export type ProductInput = z.input<typeof productSchema>;
export type ProductParsed = z.output<typeof productSchema>;

/** Minimal fields to create a draft product. */
export const newProductSchema = z.object({
  name: requiredText("Name", 2, 120),
  type: z.enum(PRODUCT_TYPES),
  categoryId: id,
});
