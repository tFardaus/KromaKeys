/**
 * Display labels for the typed spec columns. Kept free of zod so client components
 * (the catalog filters) don't pull the validation library into the storefront bundle.
 */
export const SWITCH_TYPE_LABEL = {
  LINEAR: "Linear",
  TACTILE: "Tactile",
  CLICKY: "Clicky",
} as const;
export const KEYCAP_PROFILE_LABEL = {
  CHERRY: "Cherry",
  MOA: "MOA",
  XDA: "XDA",
  OEM: "OEM",
} as const;
export const KEYCAP_MATERIAL_LABEL = { PBT: "PBT", ABS: "ABS" } as const;

/** Format a spec number without trailing zeros: 2 → "2.0", 3.85 → "3.85". */
export function formatMm(value: number): string {
  return `${value.toFixed(value * 10 === Math.round(value * 10) ? 1 : 2)} mm`;
}

export function formatGrams(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)} g`;
}
