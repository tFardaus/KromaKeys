/**
 * Bangladeshi mobile numbers (Requirement 8.3).
 * Accepts 01XXXXXXXXX, 8801XXXXXXXXX, +8801XXXXXXXXX, with spaces or dashes.
 * Operator prefixes 013–019. Returns the 11-digit form, or null if invalid.
 */
const BD_MOBILE = /^01[3-9]\d{8}$/;

export function normalizeBdPhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "").replace(/^\+/, "");
  const local = digits.startsWith("880") ? digits.slice(2) : digits;
  return BD_MOBILE.test(local) ? local : null;
}

export function isBdPhone(input: string): boolean {
  return normalizeBdPhone(input) !== null;
}

/** 01712345678 → "01712-345678" for display. */
export function formatBdPhone(normalized: string): string {
  return BD_MOBILE.test(normalized) ? `${normalized.slice(0, 5)}-${normalized.slice(5)}` : normalized;
}
