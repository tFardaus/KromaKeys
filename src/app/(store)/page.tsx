import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BuyLedger } from "@/components/store/buy-ledger";
import { JsonLd } from "@/components/store/json-ld";
import { ProductCard, ProductSheet } from "@/components/store/product-card";
import { ProductDocket } from "@/components/store/product-docket";
import { Container, SectionHeading } from "@/components/store/section";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";
import { categoryPath, productPath } from "@/lib/seo/urls";
import { getHomeData, getSettings } from "@/server/catalog/queries";

export const metadata = buildMetadata({
  title: "KromaKeys | Mechanical Keyboard Keycaps & Switches in Bangladesh",
  fallbackTitle: "KromaKeys",
  fallbackDescription:
    "Authentic mechanical keyboard switches, PBT and ABS keycap sets, and accessories, sourced direct from the brands. Cash on delivery across Bangladesh.",
  path: "/",
});

export default async function HomePage() {
  const [{ hero, featured, newest, categories }, settings] = await Promise.all([
    getHomeData(),
    getSettings(),
  ]);
  const threshold = settings.lowStockThreshold;

  return (
    <>
      {hero ? (
        <section aria-label="Flagship product">
          <ProductDocket
            product={hero}
            ledger={
              <BuyLedger
                threshold={threshold}
                product={{
                  id: hero.id,
                  slug: hero.slug,
                  name: hero.name,
                  variantLabel: hero.variantLabel,
                  variants: hero.variants,
                  image: hero.images[0] ?? null,
                }}
              />
            }
            footer={
              <Link
                href={productPath(hero.slug)}
                className="inline-flex items-center gap-1.5 text-sm text-violet-text hover:underline"
              >
                Full specs and photos
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            }
          />
        </section>
      ) : (
        <Container className="py-16">
          <h1 className="text-5xl tracking-[-0.035em]">KromaKeys</h1>
          <p className="mt-4 text-slate">New stock is on its way. Check back soon.</p>
        </Container>
      )}

      {categories.length > 0 && (
        <section aria-labelledby="categories" className="pt-16">
          <Container>
            <SectionHeading id="categories" title="Shop by category" />
            <ul className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((c) => (
                <li
                  key={c.id}
                  className="border-b border-line sm:odd:border-r lg:border-r lg:[&:nth-child(3n)]:border-r-0"
                >
                  <Link
                    href={categoryPath(c.slug)}
                    className="group flex h-full flex-col gap-3 p-5 transition-colors hover:bg-surface sm:p-6"
                  >
                    <span className="flex items-baseline justify-between gap-4">
                      <span className="font-heading text-2xl font-bold tracking-[-0.025em] text-ivory">
                        {c.name}
                      </span>
                      <span className="font-mono text-xs text-slate">
                        {c.productCount} {c.productCount === 1 ? "product" : "products"}
                      </span>
                    </span>
                    {c.description && (
                      <span className="line-clamp-2 text-sm text-slate">{c.description}</span>
                    )}
                    <span className="mt-auto inline-flex items-center gap-1.5 text-sm text-violet-text">
                      Browse {c.name.toLowerCase()}
                      <ArrowRight
                        className="size-4 transition-transform duration-300 group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {featured.length > 0 && (
        <section aria-labelledby="featured" className="pt-16">
          <Container>
            <SectionHeading
              id="featured"
              title="Featured"
              link={{ href: "/shop", label: "Shop all" }}
            />
            <ProductSheet>
              {featured.map((p) => (
                <ProductCard key={p.id} product={p} threshold={threshold} />
              ))}
            </ProductSheet>
          </Container>
        </section>
      )}

      {newest.length > 0 && (
        <section aria-labelledby="new" className="pt-16">
          <Container>
            <SectionHeading
              id="new"
              title="New arrivals"
              link={featured.length === 0 ? { href: "/shop", label: "Shop all" } : undefined}
            />
            <ProductSheet>
              {newest.map((p) => (
                <ProductCard key={p.id} product={p} threshold={threshold} />
              ))}
            </ProductSheet>
          </Container>
        </section>
      )}

      <JsonLd data={organizationJsonLd({ name: settings.storeName, ...settings })} />
      <JsonLd data={websiteJsonLd(settings.storeName)} />
    </>
  );
}
