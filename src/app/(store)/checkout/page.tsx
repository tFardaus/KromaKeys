import type { Metadata } from "next";
import { CheckoutForm } from "@/components/store/checkout/checkout-form";
import { Container } from "@/components/store/section";
import { getActiveZones } from "@/server/catalog/queries";

// Never indexed, whatever INDEXING_ENABLED says (Requirement 21.9).
export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const zones = await getActiveZones();
  return (
    <Container className="pt-8 pb-4 sm:pt-12">
      <header className="border-b border-line pb-6">
        <h1 className="text-4xl tracking-[-0.035em] sm:text-5xl">Checkout</h1>
        <p className="mt-2 text-slate">No account needed. You pay cash when your order arrives.</p>
      </header>
      <div className="pt-8">
        {zones.length === 0 ? (
          <div className="border border-line px-6 py-14 text-center">
            <h2 className="text-2xl">Ordering is paused right now</h2>
            <p className="mx-auto mt-2 max-w-md text-slate">
              We aren’t taking deliveries at the moment. Please check back soon.
            </p>
          </div>
        ) : (
          <CheckoutForm zones={zones} />
        )}
      </div>
    </Container>
  );
}
