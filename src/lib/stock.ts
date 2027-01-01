/** Stock status rules (Glossary: Low Stock, Out of Stock). Pure, shared by storefront and admin. */

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export function stockStatus(stock: number, threshold = DEFAULT_LOW_STOCK_THRESHOLD): StockStatus {
  if (stock <= 0) return "out_of_stock";
  if (stock <= threshold) return "low_stock";
  return "in_stock";
}

/**
 * Product-level status from its active variants' stock. Low Stock is per Variant (Glossary),
 * so a product is In Stock when any variant is, Low Stock when every variant with stock is low.
 */
export function productStockStatus(
  variantStocks: number[],
  threshold = DEFAULT_LOW_STOCK_THRESHOLD,
): StockStatus {
  return stockStatus(Math.max(0, ...variantStocks), threshold);
}
