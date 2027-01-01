import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ClearCartOnce } from "@/components/store/checkout/clear-cart-once";
import { Container } from "@/components/store/section";
import { formatDateTime } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { formatBdPhone } from "@/lib/phone";
import { productPath } from "@/lib/seo/urls";
import { getOrderByToken } from "@/server/orders/queries";

// Personal details: never indexed, never cached, never in the sitemap (Requirement 10.3–10.4).
export const metadata: Metadata = {
  title: "Order received",
  robots: { index: false, follow: false, nocache: true },
};

export default function OrderPage({ params }: PageProps<"/order/[token]">) {
  return (
    <Container className="pt-8 sm:pt-12">
      <Suspense fallback={<p className="py-16 text-slate">Loading your order…</p>}>
        <OrderContent params={params} />
      </Suspense>
    </Container>
  );
}

async function OrderContent({ params }: Pick<PageProps<"/order/[token]">, "params">) {
  // Always per request: this page must never be stored as a static or ISR render.
  await connection();
  const { token } = await params;
  const order = await getOrderByToken(token);
  if (!order) notFound();

  return (
    <>
      <ClearCartOnce token={token} />
      <header className="grid gap-4 border-b border-line pb-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <p className="text-sm text-success">Order received</p>
          <h1 className="mt-2 text-4xl tracking-[-0.035em] sm:text-5xl">
            Thank you, {order.customerName.split(" ")[0]}
          </h1>
          <p className="mt-3 max-w-[60ch] text-slate">
            We’ll call{" "}
            <span className="font-mono text-ivory">{formatBdPhone(order.customerPhone)}</span> to
            confirm your order, then send it out. Keep your order number to track it.
          </p>
        </div>
        <dl className="rounded-lg border border-line px-5 py-4 font-mono">
          <dt className="text-[0.6875rem] tracking-[0.08em] text-slate uppercase">Order number</dt>
          <dd className="mt-1 text-2xl text-ivory">{order.orderNumber}</dd>
          <dd className="mt-1 text-xs text-slate">{formatDateTime(order.placedAt)}</dd>
        </dl>
      </header>

      <div className="grid gap-10 pt-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
        <section aria-labelledby="items">
          <h2 id="items" className="text-2xl tracking-[-0.025em]">
            Items
          </h2>
          <ul className="mt-4 border-t border-line">
            {order.items.map((it) => (
              <li key={it.id} className="flex gap-4 border-b border-line py-4">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-md border border-line bg-surface">
                  {it.imageUrl && (
                    <Image src={it.imageUrl} alt="" fill sizes="64px" className="object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={productPath(it.productSlug)} className="text-ivory hover:underline">
                    {it.productName}
                  </Link>
                  <p className="font-mono text-xs text-slate">
                    {it.variantName} · {it.sku}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate">
                    {it.quantity} × {formatBDT(it.unitPrice)}
                  </p>
                </div>
                <p className="font-mono text-ivory">{formatBDT(it.lineTotal)}</p>
              </li>
            ))}
          </ul>
          <dl className="ml-auto grid max-w-sm gap-2 pt-4 font-mono text-sm">
            <div className="flex justify-between">
              <dt className="font-sans text-slate">Subtotal</dt>
              <dd>{formatBDT(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="font-sans text-slate">Delivery, {order.deliveryZoneName}</dt>
              <dd>{formatBDT(order.shippingFee)}</dd>
            </div>
            <div className="mt-1 flex items-baseline justify-between border-t border-line pt-3">
              <dt className="font-sans text-ivory">Total payable on delivery</dt>
              <dd className="text-xl text-ivory">{formatBDT(order.total)}</dd>
            </div>
          </dl>
        </section>

        <aside aria-labelledby="delivery" className="grid content-start gap-6">
          <div>
            <h2 id="delivery" className="text-2xl tracking-[-0.025em]">
              Delivery
            </h2>
            <dl className="mt-4 grid gap-3 border-t border-line pt-4 text-sm">
              <div>
                <dt className="text-slate">Name</dt>
                <dd className="text-ivory">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-slate">Mobile</dt>
                <dd className="font-mono text-ivory">{formatBdPhone(order.customerPhone)}</dd>
              </div>
              <div>
                <dt className="text-slate">Address</dt>
                <dd className="whitespace-pre-line text-ivory">{order.shippingAddress}</dd>
              </div>
              {order.customerNote && (
                <div>
                  <dt className="text-slate">Your note</dt>
                  <dd className="whitespace-pre-line text-ivory">{order.customerNote}</dd>
                </div>
              )}
              <div>
                <dt className="text-slate">Payment</dt>
                <dd className="text-ivory">Cash on delivery</dd>
              </div>
            </dl>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/track-order"
              className="keycap inline-flex h-12 items-center rounded-lg bg-violet px-6 text-sm font-medium text-on-violet hover:bg-violet-hover"
            >
              Track this order
            </Link>
            <Link
              href="/shop"
              className="inline-flex h-12 items-center rounded-lg border border-line px-6 text-sm text-ivory"
            >
              Keep shopping
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
