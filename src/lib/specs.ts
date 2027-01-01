import { z } from "zod";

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

export const SWITCH_TYPE_LABEL = { LINEAR: "Linear", TACTILE: "Tactile", CLICKY: "Clicky" } as const;
export const KEYCAP_PROFILE_LABEL = { CHERRY: "Cherry", MOA: "MOA", XDA: "XDA", OEM: "OEM" } as const;
export const KEYCAP_MATERIAL_LABEL = { PBT: "PBT", ABS: "ABS" } as const;

/** Format a spec number without trailing zeros: 2 → "2.0", 3.85 → "3.85". */
export function formatMm(value: number): string {
  return `${value.toFixed(value * 10 === Math.round(value * 10) ? 1 : 2)} mm`;
}

export function formatGrams(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)} g`;
}
