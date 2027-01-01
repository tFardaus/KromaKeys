/** Spec form fields per product type, mapped to src/lib/specs.ts keys. */
export type SpecField = {
  key: string;
  label: string;
  kind: "number" | "text" | "pins" | "boolean";
  unit?: string;
  step?: string;
  placeholder?: string;
};

export const SWITCH_SPEC_FIELDS: SpecField[] = [
  {
    key: "actuationForceG",
    label: "Actuation force",
    kind: "number",
    unit: "g",
    step: "0.5",
    placeholder: "45",
  },
  {
    key: "bottomOutForceG",
    label: "Bottom-out force",
    kind: "number",
    unit: "g",
    step: "0.5",
    placeholder: "55",
  },
  {
    key: "preTravelMm",
    label: "Pre-travel",
    kind: "number",
    unit: "mm",
    step: "0.05",
    placeholder: "2.0",
  },
  {
    key: "totalTravelMm",
    label: "Total travel",
    kind: "number",
    unit: "mm",
    step: "0.05",
    placeholder: "3.8",
  },
  { key: "stem", label: "Stem material", kind: "text", placeholder: "POM" },
  { key: "topHousing", label: "Top housing", kind: "text", placeholder: "PC" },
  { key: "bottomHousing", label: "Bottom housing", kind: "text", placeholder: "Nylon" },
  { key: "spring", label: "Spring", kind: "text", placeholder: "22 mm single-stage" },
  { key: "pins", label: "Pins", kind: "pins" },
  { key: "factoryLubed", label: "Factory lubed", kind: "boolean" },
];

export const KEYCAP_SPEC_FIELDS: SpecField[] = [
  { key: "legendType", label: "Legend type", kind: "text", placeholder: "Dye-sublimated" },
  { key: "keyCount", label: "Key count", kind: "number", step: "1", placeholder: "143" },
  {
    key: "thicknessMm",
    label: "Thickness",
    kind: "number",
    unit: "mm",
    step: "0.05",
    placeholder: "1.5",
  },
  { key: "layoutSupport", label: "Layout support", kind: "text", placeholder: "ANSI, ISO" },
];

/** Form strings → specs object for the server schema. Empty fields are omitted. */
export function buildSpecs(
  type: "SWITCH" | "KEYCAP" | "ACCESSORY",
  fields: Record<string, string>,
  custom: { label: string; value: string }[],
): Record<string, unknown> {
  if (type === "ACCESSORY") {
    return {
      custom: custom
        .map((c) => ({ label: c.label.trim(), value: c.value.trim() }))
        .filter((c) => c.label || c.value),
    };
  }
  const defs = type === "SWITCH" ? SWITCH_SPEC_FIELDS : KEYCAP_SPEC_FIELDS;
  const out: Record<string, unknown> = {};
  for (const d of defs) {
    const raw = (fields[d.key] ?? "").trim();
    if (!raw) continue;
    if (d.kind === "number") out[d.key] = Number(raw);
    else if (d.kind === "pins") out[d.key] = Number(raw);
    else if (d.kind === "boolean") out[d.key] = raw === "true";
    else out[d.key] = raw;
  }
  return out;
}

/** Stored specs → form strings. */
export function specsToFields(specs: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(specs ?? {})) {
    if (k === "custom") continue;
    if (typeof v === "number" || typeof v === "string" || typeof v === "boolean")
      out[k] = String(v);
  }
  return out;
}
