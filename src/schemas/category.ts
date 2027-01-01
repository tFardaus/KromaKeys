import { z } from "zod";
import {
  optionalText,
  requiredText,
  seoFields,
  slugField,
  STORAGE_KEY_PATTERN,
  urlMatchesKey,
} from "./common";

export const categoryBannerSchema = z
  .object({
    url: z.string().min(1).max(500),
    key: z.string().regex(STORAGE_KEY_PATTERN, "Invalid image."),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    alt: z.string().trim().min(1, "Describe the banner image for screen readers.").max(200),
  })
  .refine(urlMatchesKey, { message: "Invalid image.", path: ["url"] })
  .nullable();

export const categorySchema = z.object({
  name: requiredText("Name", 2, 60),
  slug: slugField,
  description: optionalText(1000),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean(),
  banner: categoryBannerSchema,
  ...seoFields,
});

export type CategoryInput = z.input<typeof categorySchema>;
