import { notFound } from "next/navigation";
import { Suspense } from "react";
import Markdown, { type Components } from "react-markdown";
import { Breadcrumbs } from "@/components/store/breadcrumbs";
import { BuyLedger, BuyLedgerFromUrl, type LedgerProduct } from "@/components/store/buy-ledger";
import { JsonLd } from "@/components/store/json-ld";
import { ProductCard, ProductSheet } from "@/components/store/product-card";
import { ProductDocket } from "@/components/store/product-docket";
import { Container, SectionHeading } from "@/components/store/section";
import { priceForSchema } from "@/lib/money";
import { specTable } from "@/lib/product-specs";
import { productJsonLd } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";
import { categoryPath, productPath } from "@/lib/seo/urls";
import {
  getActiveProductSlugs,
  getProductBySlug,
  getRelatedProducts,
  getSettings,
} from "@/server/catalog/queries";

/** Admin-written headings sit under this section's h2, so they start at h3 (Requirement 20.4). */
const MARKDOWN_HEADINGS: Components = {
  h1: ({ children }) => <h3>{children}</h3>,
  h2: ({ children }) => <h3>{children}</h3>,
  h3: ({ children }) => <h4>{children}</h4>,
  h4: ({ children }) => <h4>{children}</h4>,
  h5: ({ children }) => <h4>{children}</h4>,
  h6: ({ children }) => <h4>{children}</h4>,
};

export async function generateStaticParams() {
  const slugs = await getActiveProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Product not found" };
  const primary = p.images[0];
  return buildMetadata({
    title: p.metaTitle,
    fallbackTitle: p.name,
    description: p.metaDescription,
    fallbackDescription: p.shortDescription || p.description || p.name,
    image: p.ogImageUrl
      ? { url: p.ogImageUrl, alt: p.name }
      : primary
        ? { url: primary.url, width: primary.width, height: primary.height, alt: primary.alt }
        : null,
    // ?variant= never changes the canonical (Requirement 21.7).
    path: productPath(p.slug),
    other: { "product:price:amount": priceForSchema(p.price), "product:price:currency": "BDT" },
  });
}

/**
 * Not async: params are read inside <Suspense>, so products published after the build render
 * on demand behind the shell and are then cached (Next docs "ISR with Cache Components").
 * Slugs from generateStaticParams are still prerendered in full at build time.
 */
export default function ProductPage({ params }: PageProps<"/product/[slug]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}

function ProductSkeleton() {
  return (
    <div aria-hidden className="border-t border-line">
      <div className="mx-auto grid max-w-[90rem] gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-12">
        <div className="aspect-square animate-pulse rounded-lg bg-surface-raised" />
        <div className="grid content-start gap-4">
          <div className="h-14 w-3/4 animate-pulse rounded-md bg-surface-raised" />
          <div className="h-5 w-1/2 animate-pulse rounded-sm bg-surface-raised" />
          <div className="mt-6 h-40 animate-pulse rounded-md bg-surface-raised" />
        </div>
      </div>
    </div>
  );
}

async function ProductContent({ params }: Pick<PageProps<"/product/[slug]">, "params">) {
  const { slug } = await params;
  const [p, settings] = await Promise.all([getProductBySlug(slug), getSettings()]);
  if (!p) notFound();

  const threshold = settings.lowStockThreshold;
  const related = await getRelatedProducts(p.id, p.category.id);
  const specs = specTable(p);
  const ledgerProduct: LedgerProduct = {
    id: p.id,
    slug: p.slug,
    name: p.name,
    variantLabel: p.variantLabel,
    variants: p.variants,
    image: p.images[0] ?? null,
  };

  return (
    <article>
      <Container className="py-4">
        <Breadcrumbs
          items={[
            { name: "Home", path: "/" },
            { name: p.category.name, path: categoryPath(p.category.slug) },
            { name: p.name, path: productPath(p.slug) },
          ]}
        />
      </Container>

      <div className="border-t border-line">
        <div className="mx-auto max-w-[90rem]">
          <ProductDocket
            product={p}
            ledger={
              // The static shell shows the default selection; ?variant= applies once it streams in.
              <Suspense fallback={<BuyLedger product={ledgerProduct} threshold={threshold} />}>
                <BuyLedgerFromUrl product={ledgerProduct} threshold={threshold} />
              </Suspense>
            }
          />
        </div>
      </div>

      <Container className="grid gap-12 pt-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
        <section aria-labelledby="about-product">
          <h2 id="about-product" className="text-2xl tracking-[-0.025em]">
            About this {p.type === "SWITCH" ? "switch" : p.type === "KEYCAP" ? "set" : "product"}
          </h2>
          <div className="prose-docket mt-5 max-w-[68ch]">
            <Markdown skipHtml components={MARKDOWN_HEADINGS}>
              {p.description}
            </Markdown>
          </div>
        </section>

        {specs.length > 0 && (
          <section aria-labelledby="specs">
            <h2 id="specs" className="text-2xl tracking-[-0.025em]">
              Technical specs
            </h2>
            <table className="mt-5 w-full border-t border-line font-mono text-sm">
              <tbody>
                {specs.map((s) => (
                  <tr key={s.label} className="border-b border-line">
                    <th scope="row" className="w-1/2 py-3 pr-4 text-left font-normal text-slate">
                      {s.label}
                    </th>
                    <td className="py-3 text-ivory">{s.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </Container>

      {related.length > 0 && (
        <section aria-labelledby="related" className="pt-16">
          <Container>
            <SectionHeading
              id="related"
              title={`More ${p.category.name.toLowerCase()}`}
              link={{
                href: categoryPath(p.category.slug),
                label: `All ${p.category.name.toLowerCase()}`,
              }}
            />
            <ProductSheet>
              {related.map((r) => (
                <ProductCard key={r.id} product={r} threshold={threshold} />
              ))}
            </ProductSheet>
          </Container>
        </section>
      )}

      <JsonLd
        data={productJsonLd({
          ...p,
          variants: p.variants,
        })}
      />
    </article>
  );
}
