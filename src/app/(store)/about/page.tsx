import Link from "next/link";
import { Container } from "@/components/store/section";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata = buildMetadata({
  fallbackTitle: "About KromaKeys",
  fallbackDescription:
    "KromaKeys sells authentic mechanical keyboard switches, keycaps and accessories in Bangladesh, sourced direct from the brands, with cash on delivery.",
  path: "/about",
});

/** Brand copy drafted from the brief and PRODUCT.md; the owner should review it (tasks.md 18). */
export default function AboutPage() {
  return (
    <Container className="py-12 sm:py-16">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <h1 className="max-w-[16ch] text-4xl leading-[1.05] tracking-[-0.035em] sm:text-6xl">
            Keyboard parts you can trust
          </h1>
          <div className="prose-docket mt-8 max-w-[62ch]">
            <p>
              KromaKeys sells mechanical keyboard switches, keycap sets and accessories to
              enthusiasts across Bangladesh. Every product is authentic and sourced direct from the
              brand that makes it, so the specs on the page are the specs in the box.
            </p>
            <p>
              Each product page lists the real maker, the SKU, the full technical specs and the
              exact stock we hold. When a kit runs low, the page says so.
            </p>
            <p>
              You pay in cash when your order arrives. There are no accounts to create: add to cart,
              check out with your phone number and address, and track the order with its order
              number.
            </p>
          </div>
        </div>
        <div className="self-start">
          <dl className="border-t border-line font-mono text-sm">
            {[
              ["Sourcing", "Direct from the brands"],
              ["Payment", "Cash on delivery"],
              ["Delivery", "Across Bangladesh"],
              ["Prices", "Bangladeshi Taka (BDT)"],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-2 border-b border-line py-3.5">
                <dt className="text-slate">{k}</dt>
                <dd className="text-ivory">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="pt-6">
            <Link
              href="/shop"
              className="keycap inline-flex h-12 items-center rounded-lg bg-violet px-6 font-sans text-sm font-medium text-on-violet hover:bg-violet-hover"
            >
              Shop all products
            </Link>
          </div>
        </div>
      </div>
    </Container>
  );
}
