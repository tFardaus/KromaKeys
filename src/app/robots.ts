import type { MetadataRoute } from "next";
import { absoluteUrl, site } from "@/lib/site";

/**
 * /robots.txt (Requirement 23.3, 23.6). Until INDEXING_ENABLED is set on the real domain,
 * every crawler is turned away; the sitemap is still generated so it can be checked.
 */
export default function robots(): MetadataRoute.Robots {
  if (!site.indexingEnabled) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/checkout", "/order/"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
