import { z } from "zod";

// No eval-based fast path: the CSP blocks it, and the probe itself logs a violation.
z.config({ jitless: true });

/**
 * Display-only technical specs stored in Product.specs (design.md D4).
 * Filterable attributes (switch type, keycap profile, material) are typed columns instead.
 */

const text = (max: number) => z.string().trim().min(1).max(max);

export const switchSpecsSchema = z.object({
  actuationForceG: z.number().positive().max(200).optional(),
  bottomOutForceG: z.number().positive().max(250).optional(),
  preTravelMm: z.number().positive().max(5).optional(),
  totalTravelMm: z.number().positive().max(6).optional(),
  stem: text(60).optional(),
  topHousing: text(60).optional(),
  bottomHousing: text(60).optional(),
  spring: text(60).optional(),
  pins: z.union([z.literal(3), z.literal(5)]).optional(),
  factoryLubed: z.boolean().optional(),
});

export const keycapSpecsSchema = z.object({
  legendType: text(60).optional(),
  keyCount: z.number().int().positive().max(1000).optional(),
  thicknessMm: z.number().positive().max(5).optional(),
  layoutSupport: text(120).optional(),
});

export const accessorySpecsSchema = z.object({
  custom: z
    .array(z.object({ label: text(40), value: text(120) }))
    .max(20)
    .default([]),
});

export type SwitchSpecs = z.infer<typeof switchSpecsSchema>;
export type KeycapSpecs = z.infer<typeof keycapSpecsSchema>;
export type AccessorySpecs = z.infer<typeof accessorySpecsSchema>;

export type ProductTypeKey = "SWITCH" | "KEYCAP" | "ACCESSORY";

export function specsSchemaFor(type: ProductTypeKey) {
  switch (type) {
    case "SWITCH":
      return switchSpecsSchema;
    case "KEYCAP":
      return keycapSpecsSchema;
    case "ACCESSORY":
      return accessorySpecsSchema;
  }
}

/** Parse stored JSON; invalid or legacy data degrades to empty specs instead of throwing. */
export function parseSpecs(type: "SWITCH", raw: unknown): SwitchSpecs;
export function parseSpecs(type: "KEYCAP", raw: unknown): KeycapSpecs;
export function parseSpecs(type: "ACCESSORY", raw: unknown): AccessorySpecs;
export function parseSpecs(type: ProductTypeKey, raw: unknown) {
  const result = specsSchemaFor(type).safeParse(raw ?? {});
  if (result.success) return result.data;
  return type === "ACCESSORY" ? { custom: [] } : {};
}

export {
  SWITCH_TYPE_LABEL,
  KEYCAP_PROFILE_LABEL,
  KEYCAP_MATERIAL_LABEL,
  formatMm,
  formatGrams,
} from "./spec-labels";
