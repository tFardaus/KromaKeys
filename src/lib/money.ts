/** All money is whole BDT integers (Requirement 27.6). */

const bdt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** 1250 → "৳1,250". South Asian digit grouping: 125000 → "৳1,25,000". */
export function formatBDT(amount: number): string {
  if (!Number.isFinite(amount)) return "৳—";
  return `৳${bdt.format(Math.round(amount))}`;
}

/** Plain number string for structured data, e.g. "1250". */
export function priceForSchema(amount: number): string {
  return String(Math.round(amount));
}
