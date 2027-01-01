import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { CatalogSkeleton } from "@/components/store/catalog/catalog-skeleton";
import { CatalogView, catalogSeo } from "@/components/store/catalog/catalog-view";
import { Container } from "@/components/store/section";
import { buildMetadata } from "@/lib/seo/metadata";
import { categoryPath } from "@/lib/seo/urls";
import { parseCatalogParams } from "@/server/catalog/params";
import { getActiveCategorySlugs, getCategoryBySlug } from "@/server/catalog/queries";

export async function generateStaticParams() {
  const slugs = await getActiveCategorySlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = await getCategoryBySlug(slug);
  if (!c) return { title: "Category not found" };
  const q = parseCatalogParams(await searchParams);
  const path = categoryPath(c.slug);
  const seo = catalogSeo(path, q);
  const name = q.page > 1 ? `${c.name}, page ${q.page}` : c.name;
  return buildMetadata({
    title: q.page > 1 ? null : c.metaTitle,
    fallbackTitle: `${name} in Bangladesh`,
    description: c.metaDescription,
    fallbackDescription:
      c.description ||
      `Shop ${c.name.toLowerCase()} for mechanical keyboards at KromaKeys. Authentic products, cash on delivery across Bangladesh.`,
    image: c.ogImageUrl
      ? { url: c.ogImageUrl, alt: c.name }
      : c.banner
        ? { ...c.banner, alt: c.banner.alt || c.name }
        : null,
    path: seo.canonical,
    noindex: seo.noindex,
  });
}

/** Not async: params are read inside <Suspense> so new categories render on demand (ISR). */
export default function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  return (
    <Suspense fallback={<CategorySkeleton />}>
      <CategoryContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function CategorySkeleton() {
  return (
    <Container className="pt-4">
      <div aria-hidden>
        <div className="h-5 w-40 animate-pulse rounded-sm bg-surface-raised" />
        <div className="mt-8 h-12 w-64 animate-pulse rounded-md bg-surface-raised" />
        <div className="mt-8 border-t border-line pt-8">
          <CatalogSkeleton />
        </div>
      </div>
    </Container>
  );
}

async function CategoryContent({ params, searchParams }: PageProps<"/category/[slug]">) {
  const { slug } = await params;
  const c = await getCategoryBySlug(slug);
  if (!c) notFound();
  const path = categoryPath(c.slug);

  return (
    <Container className="pt-4">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: c.name, path },
        ]}
      />
      <header className="grid gap-3 border-b border-line pt-8 pb-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <h1 className="text-4xl tracking-[-0.035em] sm:text-5xl">{c.name}</h1>
          {c.description && <p className="mt-3 max-w-[60ch] text-slate">{c.description}</p>}
        </div>
        <p className="font-mono text-sm text-slate">
          {c.productCount} {c.productCount === 1 ? "product" : "products"}
        </p>
      </header>
      <div className="pt-8">
        <Suspense fallback={<CatalogSkeleton />}>
          <CatalogView
            path={path}
            searchParams={searchParams}
            scope={{ slug: c.slug, name: c.name }}
          />
        </Suspense>
      </div>
    </Container>
  );
}
