import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogSkeleton } from "@/components/store/catalog/catalog-skeleton";
import { CatalogView, catalogSeo } from "@/components/store/catalog/catalog-view";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { Container } from "@/components/store/section";
import { buildMetadata } from "@/lib/seo/metadata";
import { parseCatalogParams } from "@/server/catalog/params";

export async function generateMetadata({ searchParams }: PageProps<"/shop">): Promise<Metadata> {
  const q = parseCatalogParams(await searchParams, { allowCategory: true });
  const seo = catalogSeo("/shop", q);
  return buildMetadata({
    fallbackTitle:
      q.page > 1
        ? `Shop all keycaps, switches and accessories, page ${q.page}`
        : "Shop all keycaps, switches and accessories",
    fallbackDescription:
      "Browse every mechanical keyboard switch, keycap set and accessory at KromaKeys. Filter by switch type, profile, material and price. Cash on delivery across Bangladesh.",
    path: seo.canonical,
    noindex: seo.noindex,
  });
}

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <Container className="pt-4">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Shop all", path: "/shop" },
        ]}
      />
      <header className="border-b border-line pt-8 pb-8">
        <h1 className="text-4xl tracking-[-0.035em] sm:text-5xl">Shop all</h1>
        <p className="mt-3 max-w-[60ch] text-slate">
          Every switch, keycap set and accessory in stock at KromaKeys, sourced direct from the
          brands.
        </p>
      </header>
      <div className="pt-8">
        <Suspense fallback={<CatalogSkeleton />}>
          <CatalogView path="/shop" searchParams={searchParams} />
        </Suspense>
      </div>
    </Container>
  );
}
