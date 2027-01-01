import { z } from "zod";
import { optionalText, requiredText, seoFields, slugField } from "./common";

export const categoryBannerSchema = z
  .object({
    url: z.string().min(1).max(500),
    key: z.string().min(1).max(300),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    alt: z.string().trim().min(1, "Describe the banner image for screen readers.").max(200),
  })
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
