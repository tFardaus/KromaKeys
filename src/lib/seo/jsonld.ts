import { priceForSchema } from "@/lib/money";
import { absoluteUrl } from "@/lib/site";
import { stripMarkdown, truncateAtWord } from "./text";
import { absolute, productPath } from "./urls";

/**
 * schema.org builders (design.md "JSON-LD", Requirement 22). Values that are unknown are
 * dropped by `clean()`: no placeholders, empty strings, ratings or reviews.
 */

type Json = string | number | boolean | null | undefined | Json[] | { [k: string]: Json };

/** Removes undefined, null, empty strings, empty arrays and empty objects, recursively. */
export function clean<T extends Json>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => clean(v)).filter((v) => !isEmpty(v)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, Json> = {};
    for (const [k, v] of Object.entries(value)) {
      const c = clean(v);
      if (!isEmpty(c)) out[k] = c;
    }
    return out as T;
  }
  return value;
}

function isEmpty(v: Json): boolean {
  if (v === undefined || v === null) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.keys(v).length === 0;
  return false;
}

export const organizationId = () => absoluteUrl("/#organization");

export function organizationJsonLd(s: {
  name: string;
  contactPhone: string | null;
  contactEmail: string | null;
  social: { url: string }[];
}) {
  const hasContact = Boolean(s.contactPhone || s.contactEmail);
  return clean({
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": organizationId(),
    name: s.name,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/logo.png"),
    contactPoint: hasContact
      ? {
          "@type": "ContactPoint",
          contactType: "customer service",
          telephone: s.contactPhone ?? undefined,
          email: s.contactEmail ?? undefined,
          areaServed: "BD",
          availableLanguage: "en",
        }
      : undefined,
    sameAs: s.social.map((x) => x.url),
  });
}

export function websiteJsonLd(name: string) {
  return clean({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    url: absoluteUrl("/"),
    publisher: { "@id": organizationId() },
  });
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return clean({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path),
    })),
  });
}

type ProductForSchema = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  shortDescription: string | null;
  description: string;
  images: { url: string }[];
  type: "SWITCH" | "KEYCAP" | "ACCESSORY";
  variantAxis: "SIZE" | "COLOR" | "PATTERN" | "MATERIAL" | null;
  variants: { name: string; sku: string; price: number; stock: number }[];
};

const VARIES_BY: Record<NonNullable<ProductForSchema["variantAxis"]>, string> = {
  SIZE: "https://schema.org/size",
  COLOR: "https://schema.org/color",
  PATTERN: "https://schema.org/pattern",
  MATERIAL: "https://schema.org/material",
};

function offer(url: string, price: number, stock: number) {
  return {
    "@type": "Offer",
    url,
    price: priceForSchema(price),
    priceCurrency: "BDT",
    availability: stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@id": organizationId() },
  };
}

/** Product for one active variant, ProductGroup for several (Requirement 22.2–22.3). */
export function productJsonLd(p: ProductForSchema) {
  const url = absoluteUrl(productPath(p.slug));
  const images = p.images.map((i) => absolute(i.url));
  const description = truncateAtWord(stripMarkdown(p.shortDescription || p.description), 5000);
  const brand = { "@type": "Brand", name: p.brand };

  if (p.variants.length === 1) {
    const v = p.variants[0]!;
    return clean({
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.name,
      image: images,
      description,
      sku: v.sku,
      brand,
      offers: offer(url, v.price, v.stock),
    });
  }

  // variesBy is required (Requirement 22.3). Keycap kits (Base, Novelties, Full) differ by the
  // size of the set, so they fall back to size when the admin hasn't picked an axis.
  const axis = p.variantAxis ?? (p.type === "KEYCAP" ? "SIZE" : null);
  return clean({
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    name: p.name,
    url,
    image: images,
    description,
    brand,
    productGroupID: p.id,
    variesBy: axis ? VARIES_BY[axis] : undefined,
    hasVariant: p.variants.map((v) => {
      const variantUrl = `${url}?variant=${encodeURIComponent(v.sku)}`;
      return {
        "@type": "Product",
        name: `${p.name}, ${v.name}`,
        sku: v.sku,
        image: images[0],
        ...(axis === "SIZE" ? { size: v.name } : {}),
        ...(axis === "COLOR" ? { color: v.name } : {}),
        ...(axis === "PATTERN" ? { pattern: v.name } : {}),
        ...(axis === "MATERIAL" ? { material: v.name } : {}),
        offers: offer(variantUrl, v.price, v.stock),
      };
    }),
  });
}
