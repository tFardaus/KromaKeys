import {
  formatGrams,
  formatMm,
  KEYCAP_MATERIAL_LABEL,
  KEYCAP_PROFILE_LABEL,
  parseSpecs,
  SWITCH_TYPE_LABEL,
} from "@/lib/specs";

type SpecSource = {
  type: "SWITCH" | "KEYCAP" | "ACCESSORY";
  brand: string;
  switchType: keyof typeof SWITCH_TYPE_LABEL | null;
  keycapProfile: keyof typeof KEYCAP_PROFILE_LABEL | null;
  keycapMaterial: keyof typeof KEYCAP_MATERIAL_LABEL | null;
  actuationForceG?: number | null;
  specs?: unknown;
};

export type SpecRow = { label: string; value: string };

/** Card pills: "Linear · 45 g" for switches, "PBT · Cherry" for keycaps (Requirement 5.2–5.3). */
export function specPills(p: SpecSource): string[] {
  if (p.type === "SWITCH" && p.switchType) {
    const force = p.actuationForceG ? ` · ${formatGrams(p.actuationForceG)}` : "";
    return [`${SWITCH_TYPE_LABEL[p.switchType]}${force}`];
  }
  if (p.type === "KEYCAP" && p.keycapMaterial && p.keycapProfile) {
    return [
      `${KEYCAP_MATERIAL_LABEL[p.keycapMaterial]} · ${KEYCAP_PROFILE_LABEL[p.keycapProfile]}`,
    ];
  }
  return [];
}

/** The four headline facts in the docket's spec strip. Unknown facts are skipped. */
export function specStrip(p: SpecSource): SpecRow[] {
  const rows: (SpecRow | null)[] = [];
  if (p.type === "SWITCH") {
    const s = parseSpecs("SWITCH", p.specs);
    rows.push(
      p.switchType ? { label: "Type", value: SWITCH_TYPE_LABEL[p.switchType] } : null,
      s.actuationForceG ? { label: "Actuation", value: formatGrams(s.actuationForceG) } : null,
      s.totalTravelMm ? { label: "Travel", value: formatMm(s.totalTravelMm) } : null,
    );
  } else if (p.type === "KEYCAP") {
    const s = parseSpecs("KEYCAP", p.specs);
    rows.push(
      p.keycapMaterial
        ? { label: "Material", value: KEYCAP_MATERIAL_LABEL[p.keycapMaterial] }
        : null,
      p.keycapProfile ? { label: "Profile", value: KEYCAP_PROFILE_LABEL[p.keycapProfile] } : null,
      s.legendType ? { label: "Legends", value: s.legendType } : null,
    );
  } else {
    const s = parseSpecs("ACCESSORY", p.specs);
    rows.push(...s.custom.slice(0, 3).map((c) => ({ label: c.label, value: c.value })));
  }
  rows.push({ label: "Brand", value: p.brand });
  return rows.filter((r): r is SpecRow => r !== null);
}

/** Full technical specs table; empty specs are omitted (Requirement 6.7). */
export function specTable(p: SpecSource): SpecRow[] {
  const rows: (SpecRow | null)[] = [{ label: "Brand", value: p.brand }];
  if (p.type === "SWITCH") {
    const s = parseSpecs("SWITCH", p.specs);
    rows.push(
      p.switchType ? { label: "Switch type", value: SWITCH_TYPE_LABEL[p.switchType] } : null,
      s.actuationForceG
        ? { label: "Actuation force", value: formatGrams(s.actuationForceG) }
        : null,
      s.bottomOutForceG
        ? { label: "Bottom-out force", value: formatGrams(s.bottomOutForceG) }
        : null,
      s.preTravelMm ? { label: "Pre-travel", value: formatMm(s.preTravelMm) } : null,
      s.totalTravelMm ? { label: "Total travel", value: formatMm(s.totalTravelMm) } : null,
      s.stem ? { label: "Stem", value: s.stem } : null,
      s.topHousing ? { label: "Top housing", value: s.topHousing } : null,
      s.bottomHousing ? { label: "Bottom housing", value: s.bottomHousing } : null,
      s.spring ? { label: "Spring", value: s.spring } : null,
      s.pins ? { label: "Pins", value: `${s.pins}-pin` } : null,
      s.factoryLubed === undefined
        ? null
        : { label: "Factory lubed", value: s.factoryLubed ? "Yes" : "No" },
    );
  } else if (p.type === "KEYCAP") {
    const s = parseSpecs("KEYCAP", p.specs);
    rows.push(
      p.keycapMaterial
        ? { label: "Material", value: KEYCAP_MATERIAL_LABEL[p.keycapMaterial] }
        : null,
      p.keycapProfile ? { label: "Profile", value: KEYCAP_PROFILE_LABEL[p.keycapProfile] } : null,
      s.legendType ? { label: "Legends", value: s.legendType } : null,
      s.thicknessMm ? { label: "Thickness", value: formatMm(s.thicknessMm) } : null,
      s.keyCount ? { label: "Keys", value: String(s.keyCount) } : null,
      s.layoutSupport ? { label: "Layouts", value: s.layoutSupport } : null,
    );
  } else {
    const s = parseSpecs("ACCESSORY", p.specs);
    rows.push(...s.custom.map((c) => ({ label: c.label, value: c.value })));
  }
  return rows.filter((r): r is SpecRow => r !== null);
}
