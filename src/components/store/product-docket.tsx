import { specStrip } from "@/lib/product-specs";
import type { ProductDetail } from "@/server/catalog/queries";
import { ProductGallery } from "./product-gallery";

/** Shared SKU stem of the variants, e.g. KK-MDC-BASE + KK-MDC-NOV → "KK-MDC". */
export function lotNumber(skus: string[]): string {
  if (skus.length === 1) return skus[0]!;
  const parts = skus.map((s) => s.split("-"));
  const common: string[] = [];
  for (let i = 0; i < parts[0]!.length; i++) {
    const seg = parts[0]![i];
    if (parts.every((p) => p[i] === seg)) common.push(seg!);
    else break;
  }
  return common.length ? common.join("-") : skus[0]!;
}

/**
 * The lot docket: the photo with its origin ticket on one side; the name, spec strip and the
 * variant ledger on the other, separated by a single rule. Used by the home hero and the
 * product page. `ledger` is passed in so the product page can read ?variant= in Suspense.
 */
export function ProductDocket({
  product: p,
  heading: Heading = "h1",
  ledger,
  footer,
}: {
  product: ProductDetail;
  heading?: "h1" | "h2";
  ledger: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const lot = lotNumber(p.variants.map((v) => v.sku));
  const strip = specStrip(p);

  return (
    <div className="grid border-b border-line lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="border-line px-4 py-6 sm:px-6 lg:border-r lg:py-10 lg:pr-10 lg:pl-12">
        <ProductGallery
          images={p.images}
          name={p.name}
          ticket={[
            ["Brand", p.brand],
            ["Lot", lot],
          ]}
        />
      </div>

      <div className="px-4 pb-10 sm:px-6 lg:py-10 lg:pr-12 lg:pl-14">
        <Heading className="max-w-[18ch] text-[2.5rem] leading-[1.02] tracking-[-0.035em] sm:text-5xl xl:text-[4rem]">
          {p.name}
        </Heading>
        {p.shortDescription && (
          <p className="mt-4 max-w-[60ch] text-base text-slate">{p.shortDescription}</p>
        )}

        <dl className="mt-8 grid grid-cols-2 border-y border-line font-mono sm:grid-cols-4">
          {strip.map((s, i) => (
            <div
              key={s.label}
              className={`border-line py-3.5 ${i % 2 === 1 ? "border-l pl-4" : ""} sm:border-l sm:pl-4 sm:first:border-l-0 sm:first:pl-0 ${i >= 2 ? "border-t sm:border-t-0" : ""}`}
            >
              <dt className="text-[0.6875rem] tracking-[0.08em] text-slate uppercase">{s.label}</dt>
              <dd className="mt-0.5 text-sm text-ivory">{s.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-8">{ledger}</div>
        {footer && <div className="mt-6">{footer}</div>}
      </div>
    </div>
  );
}
