/**
 * Catalog URL state (Requirement 4.2–4.4, 4.9). Pure: shared by pages, canonical logic and links.
 * Unknown or malformed values are dropped instead of throwing.
 */

export const SWITCH_TYPES = ["LINEAR", "TACTILE", "CLICKY"] as const;
export const KEYCAP_PROFILES = ["CHERRY", "MOA", "XDA", "OEM"] as const;
export const KEYCAP_MATERIALS = ["PBT", "ABS"] as const;
export const SORTS = ["newest", "price-asc", "price-desc"] as const;

export type SwitchTypeKey = (typeof SWITCH_TYPES)[number];
export type KeycapProfileKey = (typeof KEYCAP_PROFILES)[number];
export type KeycapMaterialKey = (typeof KEYCAP_MATERIALS)[number];
export type SortKey = (typeof SORTS)[number];

export const PAGE_SIZE = 24;
const MAX_PRICE = 10_000_000;
const MAX_PAGE = 1000;

export type CatalogQuery = {
  /** /shop only */
  categorySlug?: string;
  switchTypes: SwitchTypeKey[];
  profiles: KeycapProfileKey[];
  materials: KeycapMaterialKey[];
  priceMin?: number;
  priceMax?: number;
  inStock: boolean;
  sort: SortKey;
  page: number;
};

type RawParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Accepts both `?type=linear,tactile` and repeated `?type=linear&type=tactile` (GET form). */
function list<T extends string>(v: string | string[] | undefined, allowed: readonly T[]): T[] {
  const raw = (Array.isArray(v) ? v : v ? [v] : []).flatMap((s) => s.split(","));
  const picked = new Set<T>();
  for (const item of raw) {
    const upper = item.trim().toUpperCase() as T;
    if (allowed.includes(upper)) picked.add(upper);
  }
  // Stable order, so equal filters always produce the same URL and cache key.
  return allowed.filter((a) => picked.has(a));
}

function wholeNumber(v: string | undefined, max: number): number | undefined {
  if (!v || !/^\d{1,9}$/.test(v.trim())) return undefined;
  const n = Number(v);
  return n > max ? undefined : n;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseCatalogParams(
  sp: RawParams,
  opts: { allowCategory?: boolean } = {},
): CatalogQuery {
  const category = first(sp.category)?.trim().toLowerCase();
  let priceMin = wholeNumber(first(sp.min), MAX_PRICE);
  let priceMax = wholeNumber(first(sp.max), MAX_PRICE);
  if (priceMin === 0) priceMin = undefined;
  if (priceMin !== undefined && priceMax !== undefined && priceMin > priceMax) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }
  const sort = first(sp.sort)?.trim().toLowerCase() as SortKey | undefined;
  const page = wholeNumber(first(sp.page), MAX_PAGE);
  const inStock = first(sp.instock)?.trim();

  return {
    categorySlug: opts.allowCategory && category && SLUG.test(category) ? category : undefined,
    switchTypes: list(sp.type, SWITCH_TYPES),
    profiles: list(sp.profile, KEYCAP_PROFILES),
    materials: list(sp.material, KEYCAP_MATERIALS),
    priceMin,
    priceMax,
    inStock: inStock === "1" || inStock === "true" || inStock === "on",
    sort: sort && SORTS.includes(sort) ? sort : "newest",
    page: page && page >= 1 ? page : 1,
  };
}

/** URL query in a stable key and value order. Defaults are omitted. */
export function toSearchParams(q: CatalogQuery): URLSearchParams {
  const sp = new URLSearchParams();
  if (q.categorySlug) sp.set("category", q.categorySlug);
  if (q.switchTypes.length) sp.set("type", q.switchTypes.map((s) => s.toLowerCase()).join(","));
  if (q.profiles.length) sp.set("profile", q.profiles.map((s) => s.toLowerCase()).join(","));
  if (q.materials.length) sp.set("material", q.materials.map((s) => s.toLowerCase()).join(","));
  if (q.priceMin !== undefined) sp.set("min", String(q.priceMin));
  if (q.priceMax !== undefined) sp.set("max", String(q.priceMax));
  if (q.inStock) sp.set("instock", "1");
  if (q.sort !== "newest") sp.set("sort", q.sort);
  if (q.page > 1) sp.set("page", String(q.page));
  return sp;
}

/** Path plus query, e.g. "/shop?type=linear". */
export function catalogHref(path: string, q: CatalogQuery): string {
  const qs = toSearchParams(q).toString();
  return qs ? `${path}?${qs}` : path;
}

/** Anything except page counts as a filter (Glossary: Filtered URL). */
export function isFiltered(q: CatalogQuery): boolean {
  return (
    q.categorySlug !== undefined ||
    q.switchTypes.length > 0 ||
    q.profiles.length > 0 ||
    q.materials.length > 0 ||
    q.priceMin !== undefined ||
    q.priceMax !== undefined ||
    q.inStock ||
    q.sort !== "newest"
  );
}

/** /shop filtered by one category and nothing else → canonical is that category page. */
export function isCategoryOnly(q: CatalogQuery): boolean {
  return q.categorySlug !== undefined && !isFiltered({ ...q, categorySlug: undefined });
}

/** Number of active filters, for the "Filters (3)" count. Sort and page don't count. */
export function activeFilterCount(q: CatalogQuery): number {
  return (
    (q.categorySlug ? 1 : 0) +
    q.switchTypes.length +
    q.profiles.length +
    q.materials.length +
    (q.priceMin !== undefined || q.priceMax !== undefined ? 1 : 0) +
    (q.inStock ? 1 : 0)
  );
}

export const EMPTY_QUERY: CatalogQuery = {
  switchTypes: [],
  profiles: [],
  materials: [],
  inStock: false,
  sort: "newest",
  page: 1,
};
