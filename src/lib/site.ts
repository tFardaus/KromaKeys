/**
 * Public site configuration. No secrets here, so it can be read by metadata,
 * robots, and sitemap code without loading database credentials.
 */

function resolveSiteUrl(): string {
  const explicit = process.env.SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/+$/, "")}`;
  return "http://localhost:3000";
}

const indexingFlag = process.env.INDEXING_ENABLED?.trim().toLowerCase();

export const site = {
  name: "KromaKeys",
  url: resolveSiteUrl(),
  locale: "en_BD",
  currency: "BDT",
  timeZone: "Asia/Dhaka",
  /**
   * Search engines may index the site only on the real domain, in production,
   * when explicitly enabled (design.md Q3, Requirement 23.6).
   */
  indexingEnabled:
    process.env.NODE_ENV === "production" && (indexingFlag === "true" || indexingFlag === "1"),
} as const;

/** Absolute URL for a site path. */
export function absoluteUrl(path = "/"): string {
  return new URL(path, `${site.url}/`).toString();
}
