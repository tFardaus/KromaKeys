import { absoluteUrl } from "@/lib/site";

export const productPath = (slug: string) => `/product/${slug}`;
export const categoryPath = (slug: string) => `/category/${slug}`;

/** Site-wide fallback social image (public/og-default.png, 1200 x 630). */
export const DEFAULT_OG_IMAGE = {
  url: "/og-default.png",
  width: 1200,
  height: 630,
  alt: "KromaKeys: mechanical keyboard keycaps, switches and accessories in Bangladesh",
} as const;

/** Absolute URL for a path or an already-absolute URL (storage images). */
export function absolute(pathOrUrl: string): string {
  return /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : absoluteUrl(pathOrUrl);
}
