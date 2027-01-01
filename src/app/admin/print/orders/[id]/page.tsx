import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatBDT } from "@/lib/money";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { formatBdPhone } from "@/lib/phone";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Packing slip and invoice" };

/** A4 packing slip and invoice (Requirement 18.11). Fixed black-on-white, whatever the theme. */
export default function PrintOrderPage({ params }: PageProps<"/admin/print/orders/[id]">) {
  return (
    <Suspense fallback={<p className="p-10 text-sm">Loading…</p>}>
      <PrintContent params={params} />
    </Suspense>
  );
}

async function PrintContent({ params }: Pick<PageProps<"/admin/print/orders/[id]">, "params">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[a-z0-9]{20,32}$/.test(id)) notFound();
  const [order, settings] = await Promise.all([
    db.order.findUnique({ where: { id }, include: { items: { orderBy: { id: "asc" } } } }),
    db.storeSettings.findUnique({ where: { id: 1 } }),
  ]);
  if (!order) notFound();
  const store = settings?.storeName ?? "KromaKeys";

  const header = (title: string) => (
    <header className="flex items-start justify-between border-b border-neutral-300 pb-4">
      <div>
        <p className="font-heading text-2xl font-bold tracking-[-0.02em]">{store}</p>
        <p className="mt-1 text-xs text-neutral-600">
          {[settings?.contactAddress, settings?.contactPhone, settings?.contactEmail]
            .filter(Boolean)
            .join(" · ") || "Mechanical keyboard parts, Bangladesh"}
        </p>
      </div>
      <div className="text-right">
        <p className="text-lg font-semibold">{title}</p>
        <p className="font-mono text-sm">{order.orderNumber}</p>
        <p className="text-xs text-neutral-600">{formatDate(order.placedAt)}</p>
      </div>
    </header>
  );

  const customer = (
    <dl className="grid grid-cols-2 gap-4 py-4 text-sm">
      <div>
        <dt className="text-xs text-neutral-500 uppercase">Ship to</dt>
        <dd className="font-medium">{order.customerName}</dd>
        <dd className="font-mono">{formatBdPhone(order.customerPhone)}</dd>
        <dd className="whitespace-pre-line">{order.shippingAddress}</dd>
      </div>
      <div>
        <dt className="text-xs text-neutral-500 uppercase">Delivery</dt>
        <dd>{order.deliveryZoneName}</dd>
        <dt className="mt-2 text-xs text-neutral-500 uppercase">Payment</dt>
        <dd>Cash on delivery</dd>
        <dt className="mt-2 text-xs text-neutral-500 uppercase">Status</dt>
        <dd>{ORDER_STATUS_LABEL[order.status]}</dd>
        {order.customerNote && (
          <>
            <dt className="mt-2 text-xs text-neutral-500 uppercase">Customer note</dt>
            <dd className="whitespace-pre-line">{order.customerNote}</dd>
          </>
        )}
      </div>
    </dl>
  );

  return (
    <div className="min-h-dvh bg-neutral-100 py-8 text-neutral-900 print:bg-white print:py-0">
      <style>{`@page { size: A4; margin: 14mm; } @media print { html, body { background: #fff !important; } }`}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] justify-end print:hidden">
        <PrintButton />
      </div>

      {/* Packing slip */}
      <section
        className="mx-auto max-w-[210mm] bg-white p-10 shadow-sm print:p-0 print:shadow-none"
        aria-label="Packing slip"
      >
        {header("Packing slip")}
        {customer}
        <table className="w-full border-t border-neutral-300 text-sm">
          <thead>
            <tr className="border-b border-neutral-300 text-left text-xs text-neutral-500 uppercase">
              <th className="py-2 font-normal">Item</th>
              <th className="py-2 font-normal">SKU</th>
              <th className="py-2 text-right font-normal">Qty</th>
              <th className="py-2 text-right font-normal">Packed</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it) => (
              <tr key={it.id} className="border-b border-neutral-200">
                <td className="py-2">
                  {it.productName}
                  <span className="block text-xs text-neutral-600">{it.variantName}</span>
                </td>
                <td className="py-2 font-mono text-xs">{it.sku}</td>
                <td className="py-2 text-right font-mono">{it.quantity}</td>
                <td className="py-2 text-right">☐</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-6 text-sm">
          Collect on delivery:{" "}
          <span className="font-mono font-semibold">{formatBDT(order.total)}</span>
        </p>
      </section>

      {/* Invoice on its own page */}
      <section
        className="mx-auto mt-8 max-w-[210mm] break-before-page bg-white p-10 shadow-sm print:mt-0 print:p-0 print:shadow-none"
        aria-label="Invoice"
      >
        {header("Invoice")}
        {customer}
        <table className="w-full border-t border-neutral-300 text-sm">
          <thead>
            <tr className="border-b border-neutral-300 text-left text-xs text-neutral-500 uppercase">
              <th className="py-2 font-normal">Item</th>
              <th className="py-2 font-normal">SKU</th>
              <th className="py-2 text-right font-normal">Qty</th>
              <th className="py-2 text-right font-normal">Unit price</th>
              <th className="py-2 text-right font-normal">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it) => (
              <tr key={it.id} className="border-b border-neutral-200">
                <td className="py-2">
                  {it.productName}
                  <span className="block text-xs text-neutral-600">{it.variantName}</span>
                </td>
                <td className="py-2 font-mono text-xs">{it.sku}</td>
                <td className="py-2 text-right font-mono">{it.quantity}</td>
                <td className="py-2 text-right font-mono">{formatBDT(it.unitPrice)}</td>
                <td className="py-2 text-right font-mono">{formatBDT(it.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-4 ml-auto grid max-w-64 gap-1 font-mono text-sm">
          <div className="flex justify-between">
            <dt className="font-sans text-neutral-600">Subtotal</dt>
            <dd>{formatBDT(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="font-sans text-neutral-600">Delivery</dt>
            <dd>{formatBDT(order.shippingFee)}</dd>
          </div>
          <div className="flex justify-between border-t border-neutral-400 pt-2 text-base font-semibold">
            <dt className="font-sans">Total payable on delivery</dt>
            <dd>{formatBDT(order.total)}</dd>
          </div>
        </dl>
        <p className="mt-10 text-xs text-neutral-500">
          Placed {formatDateTime(order.placedAt)}. Prices in Bangladeshi Taka (BDT). Thank you for
          shopping with {store}.
        </p>
      </section>
    </div>
  );
}
