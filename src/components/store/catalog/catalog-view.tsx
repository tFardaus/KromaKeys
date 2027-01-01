import Link from "next/link";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { notFound } from "next/navigation";
import { formatBDT } from "@/lib/money";
import { KEYCAP_MATERIAL_LABEL, KEYCAP_PROFILE_LABEL, SWITCH_TYPE_LABEL } from "@/lib/spec-labels";
import {
  activeFilterCount,
  catalogHref,
  PAGE_SIZE,
  parseCatalogParams,
  type CatalogQuery,
} from "@/server/catalog/params";
import { getCatalogPage, getNavCategories, getSettings } from "@/server/catalog/queries";
import { ProductCard, ProductSheet } from "../product-card";
import { CatalogTransition, PendingRegion } from "./catalog-transition";
import { FilterPanel } from "./filter-panel";
import { SortSelect } from "./sort-select";

type Chip = { label: string; href: string };

/** One removable chip per active filter; each is a plain link (works without JavaScript). */
function chipsFor(path: string, q: CatalogQuery, categoryName?: string): Chip[] {
  const base = { ...q, page: 1 };
  const chips: Chip[] = [];
  if (q.categorySlug) {
    chips.push({
      label: categoryName ?? q.categorySlug,
      href: catalogHref(path, { ...base, categorySlug: undefined }),
    });
  }
  for (const t of q.switchTypes) {
    chips.push({
      label: SWITCH_TYPE_LABEL[t],
      href: catalogHref(path, { ...base, switchTypes: q.switchTypes.filter((x) => x !== t) }),
    });
  }
  for (const pr of q.profiles) {
    chips.push({
      label: KEYCAP_PROFILE_LABEL[pr],
      href: catalogHref(path, { ...base, profiles: q.profiles.filter((x) => x !== pr) }),
    });
  }
  for (const m of q.materials) {
    chips.push({
      label: KEYCAP_MATERIAL_LABEL[m],
      href: catalogHref(path, { ...base, materials: q.materials.filter((x) => x !== m) }),
    });
  }
  if (q.priceMin !== undefined || q.priceMax !== undefined) {
    const label =
      q.priceMin !== undefined && q.priceMax !== undefined
        ? `${formatBDT(q.priceMin)} to ${formatBDT(q.priceMax)}`
        : q.priceMin !== undefined
          ? `From ${formatBDT(q.priceMin)}`
          : `Up to ${formatBDT(q.priceMax!)}`;
    chips.push({
      label,
      href: catalogHref(path, { ...base, priceMin: undefined, priceMax: undefined }),
    });
  }
  if (q.inStock)
    chips.push({ label: "In stock only", href: catalogHref(path, { ...base, inStock: false }) });
  return chips;
}

function Pagination({ path, q, pageCount }: { path: string; q: CatalogQuery; pageCount: number }) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1);
  const link = (page: number) => catalogHref(path, { ...q, page });
  return (
    <nav
      aria-label="Pagination"
      className="mt-10 flex flex-wrap items-center justify-center gap-1 font-mono text-sm"
    >
      {q.page > 1 && (
        <Link
          href={link(q.page - 1)}
          className="inline-flex h-10 items-center gap-1 rounded-lg px-3 text-ivory hover:bg-surface"
        >
          <ArrowLeft className="size-4" aria-hidden /> Previous
        </Link>
      )}
      <ol className="flex flex-wrap gap-1">
        {pages.map((n) => (
          <li key={n}>
            <Link
              href={link(n)}
              aria-current={n === q.page ? "page" : undefined}
              className={
                n === q.page
                  ? "inline-flex size-10 items-center justify-center rounded-lg border border-violet text-ivory"
                  : "inline-flex size-10 items-center justify-center rounded-lg text-slate hover:bg-surface hover:text-ivory"
              }
            >
              {n}
            </Link>
          </li>
        ))}
      </ol>
      {q.page < pageCount && (
        <Link
          href={link(q.page + 1)}
          className="inline-flex h-10 items-center gap-1 rounded-lg px-3 text-ivory hover:bg-surface"
        >
          Next <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </nav>
  );
}

/**
 * Filters, sort, chips, results and pagination for /shop and /category/[slug]. Reads
 * searchParams, so pages render it inside <Suspense> (design.md "Rendering modes").
 */
export async function CatalogView({
  path,
  searchParams,
  scope,
}: {
  path: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  /** Category page scope; omitted on /shop, where ?category= is a filter */
  scope?: { slug: string; name: string };
}) {
  const allowCategory = !scope;
  const q = parseCatalogParams(await searchParams, { allowCategory });
  const [result, settings, categories] = await Promise.all([
    getCatalogPage(q, scope?.slug),
    getSettings(),
    allowCategory ? getNavCategories() : Promise.resolve(undefined),
  ]);
  // A page past the last one isn't a real page (Requirement 4.9): no indexable empty result.
  if (q.page > 1 && q.page > result.pageCount) notFound();
  const categoryName = categories?.find((c) => c.slug === q.categorySlug)?.name;
  const chips = chipsFor(path, q, categoryName);
  const active = activeFilterCount(q);
  const clearHref = catalogHref(path, {
    ...q,
    page: 1,
    categorySlug: undefined,
    switchTypes: [],
    profiles: [],
    materials: [],
    priceMin: undefined,
    priceMax: undefined,
    inStock: false,
  });
  const from = result.total === 0 ? 0 : (result.page - 1) * PAGE_SIZE + 1;
  const to = Math.min(result.total, result.page * PAGE_SIZE);

  return (
    <CatalogTransition path={path} allowCategory={allowCategory}>
      <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
        <aside aria-label="Filters" className="lg:sticky lg:top-24 lg:self-start">
          <FilterPanel
            path={path}
            query={q}
            facets={result.facets}
            categories={categories}
            activeCount={active}
          />
        </aside>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <p className="font-mono text-sm text-slate" aria-live="polite">
              {result.total === 0
                ? "No products"
                : `${from}–${to} of ${result.total} ${result.total === 1 ? "product" : "products"}`}
            </p>
            <SortSelect value={q.sort} />
          </div>

          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-line py-3">
              <span className="text-sm text-slate">
                {active} {active === 1 ? "filter" : "filters"}:
              </span>
              {chips.map((c) => (
                <Link
                  key={c.label}
                  href={c.href}
                  rel="nofollow"
                  className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-line px-2.5 font-mono text-xs text-ivory hover:border-line-strong"
                >
                  {c.label}
                  <X className="size-3.5 text-slate" aria-hidden />
                  <span className="sr-only">(remove filter)</span>
                </Link>
              ))}
              <Link
                href={clearHref}
                rel="nofollow"
                className="ml-1 text-sm text-violet-text hover:underline"
              >
                Clear all
              </Link>
            </div>
          )}

          <PendingRegion>
            {result.items.length > 0 ? (
              <ProductSheet className="mt-6 md:grid-cols-2 xl:grid-cols-3">
                {result.items.map((p, i) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    threshold={settings.lowStockThreshold}
                    headingLevel={2}
                    priority={i < 2}
                  />
                ))}
              </ProductSheet>
            ) : (
              <div className="mt-6 border border-line px-6 py-14 text-center">
                <h2 className="text-xl">Nothing matches these filters</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-slate">
                  {chips.length > 0
                    ? `No products match ${chips.map((c) => c.label).join(", ")}.`
                    : "There are no products here yet."}
                </p>
                {chips.length > 0 && (
                  <Link
                    href={clearHref}
                    className="keycap mt-6 inline-flex h-11 items-center rounded-lg bg-violet px-5 text-sm font-medium text-on-violet hover:bg-violet-hover"
                  >
                    Clear all filters
                  </Link>
                )}
              </div>
            )}
            <Pagination path={path} q={q} pageCount={result.pageCount} />
          </PendingRegion>
        </div>
      </div>
    </CatalogTransition>
  );
}

/** Canonical and robots for a catalog URL (Requirement 21.5–21.6, design.md table). */
export function catalogSeo(path: string, q: CatalogQuery) {
  const filtered = activeFilterCount(q) > 0 || q.sort !== "newest";
  if (!filtered) return { canonical: q.page > 1 ? `${path}?page=${q.page}` : path, noindex: false };
  if (path === "/shop" && q.categorySlug && activeFilterCount(q) === 1 && q.sort === "newest") {
    return { canonical: `/category/${q.categorySlug}`, noindex: true };
  }
  return { canonical: path, noindex: true };
}
