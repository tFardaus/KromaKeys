import { z } from "zod";

z.config({ jitless: true }); // see src/lib/specs.ts
import { normalizeBdPhone } from "@/lib/phone";

export const MAX_LINES = 30;
export const MAX_QTY = 20;

const id = z.string().regex(/^[a-z0-9]{20,32}$/, "Invalid id.");

/** Checkout fields (Requirement 8.2–8.3). Shared by the form and the server action. */
export const checkoutSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Enter your full name (at least 2 characters).")
    .max(80, "Keep your name under 80 characters."),
  customerPhone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = normalizeBdPhone(v);
      if (!n) {
        ctx.addIssue({
          code: "custom",
          message: "Enter a Bangladeshi mobile number, like 01712345678.",
        });
        return z.NEVER;
      }
      return n;
    }),
  shippingAddress: z
    .string()
    .trim()
    .min(10, "Enter the full address, including area and city (at least 10 characters).")
    .max(300, "Keep the address under 300 characters."),
  deliveryZoneId: id.or(z.literal("")).refine((v) => v !== "", "Choose a delivery zone."),
  customerNote: z
    .string()
    .trim()
    .max(500, "Keep the note under 500 characters.")
    .optional()
    .default(""),
  items: z
    .array(z.object({ variantId: id, quantity: z.number().int().min(1).max(MAX_QTY) }))
    .min(1, "Your cart is empty.")
    .max(MAX_LINES, `Up to ${MAX_LINES} different items per order.`),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;

/** Tracking lookup (Requirement 11.5): order number is case- and space-insensitive. */
export const trackingSchema = z.object({
  orderNumber: z
    .string()
    .transform((v) => v.trim().toUpperCase().replace(/\s+/g, ""))
    .pipe(z.string().regex(/^KK-\d{4}-\d{4,}$/, "Enter the order number, like KK-2027-0042.")),
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = normalizeBdPhone(v);
      if (!n) {
        ctx.addIssue({ code: "custom", message: "Enter the mobile number used for the order." });
        return z.NEVER;
      }
      return n;
    }),
});
