import { TrackOrderForm } from "@/components/store/checkout/track-order-form";
import { Container } from "@/components/store/section";
import { buildMetadata } from "@/lib/seo/metadata";

// Indexable page; results come from a Server Action and never appear in a URL (Requirement 11.7).
export const metadata = buildMetadata({
  fallbackTitle: "Track your order",
  fallbackDescription:
    "Check the status of your KromaKeys order with your order number and mobile number. Cash on delivery across Bangladesh.",
  path: "/track-order",
});

export default function TrackOrderPage() {
  return (
    <Container className="pt-8 sm:pt-12">
      <header className="border-b border-line pb-6">
        <h1 className="text-4xl tracking-[-0.035em] sm:text-5xl">Track your order</h1>
        <p className="mt-2 max-w-[60ch] text-slate">
          Enter the order number from your confirmation page and the mobile number you ordered with.
        </p>
      </header>
      <div className="pt-8">
        <TrackOrderForm />
      </div>
    </Container>
  );
}
