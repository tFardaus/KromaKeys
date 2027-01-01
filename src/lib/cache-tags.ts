/** Cache tags for storefront data (design.md "Cache invalidation matrix"). Never put PII in a tag. */
export const tags = {
  products: "products",
  product: (id: string) => `product:${id}`,
  categories: "categories",
  category: (id: string) => `category:${id}`,
  settings: "settings",
  zones: "zones",
  sitemap: "sitemap",
} as const;
