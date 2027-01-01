import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Printer } from "lucide-react";
import { OrderStatusBadge } from "@/components/admin/order-status-badge";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatBDT } from "@/lib/money";
import { CANCELLABLE, nextFulfillmentStep, ORDER_STATUS_LABEL } from "@/lib/order-status";
import { formatBdPhone } from "@/lib/phone";
import { AddNoteForm, StatusActions } from "./order-actions";

export const metadata: Metadata = { title: "Order" };

export default async function OrderDetailPage({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[a-z0-9]{20,32}$/.test(id)) notFound();

  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: { orderBy: { id: "asc" } },
      statusEvents: {
        orderBy: { createdAt: "asc" },
        include: { admin: { select: { name: true } } },
      },
      notes: { orderBy: { createdAt: "desc" }, include: { admin: { select: { name: true } } } },
    },
  });
  if (!order) notFound();

  const next = nextFulfillmentStep(order.status);
  const cancellable = CANCELLABLE.includes(order.status) && !order.stockRestoredAt;
  const notRestocked = order.status === "CANCELLED" ? order.items.filter((i) => !i.variantId) : [];

  return (
    <>
      <PageHeader
        title={order.orderNumber}
        back={{ href: "/admin/orders", label: "Orders" }}
        description={<>Placed {formatDateTime(order.placedAt)} · Cash on delivery</>}
        actions={
          <>
            <OrderStatusBadge status={order.status} className="h-8 px-3 text-sm" />
            <Link
              href={`/admin/print/orders/${order.id}`}
              target="_blank"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line px-3 text-sm hover:bg-surface-raised"
            >
              <Printer className="size-4" aria-hidden /> Packing slip and invoice
            </Link>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-6">
          <section aria-labelledby="items" className="rounded-lg border border-line bg-surface">
            <h2 id="items" className="border-b border-line px-5 py-3 text-lg">
              Items
            </h2>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate">
                <tr className="border-b border-line">
                  <th className="px-5 py-2 font-normal">Product</th>
                  <th className="px-3 py-2 font-normal">SKU</th>
                  <th className="px-3 py-2 text-right font-normal">Qty</th>
                  <th className="px-3 py-2 text-right font-normal">Price</th>
                  <th className="px-5 py-2 text-right font-normal">Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((it) => (
                  <tr key={it.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3">
                      {it.productName}
                      <span className="block text-xs text-slate">{it.variantName}</span>
                      {!it.variantId && (
                        <span className="mt-1 block text-xs text-warning">
                          Variant deleted{order.status === "CANCELLED" ? ", not restocked" : ""}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs">{it.sku}</td>
                    <td className="px-3 py-3 text-right font-mono">{it.quantity}</td>
                    <td className="px-3 py-3 text-right font-mono">{formatBDT(it.unitPrice)}</td>
                    <td className="px-5 py-3 text-right font-mono">{formatBDT(it.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="ml-auto grid max-w-xs gap-1.5 border-t border-line px-5 py-4 font-mono text-sm">
              <div className="flex justify-between">
                <dt className="font-sans text-slate">Subtotal</dt>
                <dd>{formatBDT(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-sans text-slate">Delivery, {order.deliveryZoneName}</dt>
                <dd>{formatBDT(order.shippingFee)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base">
                <dt className="font-sans">Collect on delivery</dt>
                <dd>{formatBDT(order.total)}</dd>
              </div>
            </dl>
          </section>

          {notRestocked.length > 0 && (
            <p className="rounded-lg border border-warning/40 bg-warning/5 px-5 py-3 text-sm">
              {notRestocked.length} {notRestocked.length === 1 ? "item was" : "items were"} not
              restocked because the variant was deleted:{" "}
              {notRestocked.map((i) => `${i.productName} (${i.sku})`).join(", ")}.
            </p>
          )}

          <section aria-labelledby="timeline" className="rounded-lg border border-line bg-surface">
            <h2 id="timeline" className="border-b border-line px-5 py-3 text-lg">
              Status timeline
            </h2>
            <ol className="grid gap-3 px-5 py-4 text-sm">
              {order.statusEvents.map((e) => (
                <li key={e.id} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3">
                  <span className="font-medium">{ORDER_STATUS_LABEL[e.status]}</span>
                  <span className="text-slate">
                    <span className="font-mono text-xs">{formatDateTime(e.createdAt)}</span>
                    {" · "}
                    {e.admin?.name ?? (e.status === "PENDING" ? "Customer" : "Admin")}
                    {e.note && <span className="mt-0.5 block text-ivory">{e.note}</span>}
                  </span>
                </li>
              ))}
            </ol>
            <div className="border-t border-line px-5 py-4">
              <StatusActions
                orderId={order.id}
                status={order.status}
                next={next}
                cancellable={cancellable}
              />
            </div>
          </section>
        </div>

        <div className="grid content-start gap-6">
          <section
            aria-labelledby="customer"
            className="rounded-lg border border-line bg-surface px-5 py-4"
          >
            <h2 id="customer" className="text-lg">
              Customer
            </h2>
            <dl className="mt-3 grid gap-3 text-sm">
              <div>
                <dt className="text-slate">Name</dt>
                <dd>{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-slate">Mobile</dt>
                <dd>
                  <a
                    href={`tel:${order.customerPhone}`}
                    className="font-mono text-violet-text hover:underline"
                  >
                    {formatBdPhone(order.customerPhone)}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-slate">Address</dt>
                <dd className="whitespace-pre-line">{order.shippingAddress}</dd>
              </div>
              <div>
                <dt className="text-slate">Delivery zone</dt>
                <dd>{order.deliveryZoneName}</dd>
              </div>
              {order.customerNote && (
                <div>
                  <dt className="text-slate">Customer note</dt>
                  <dd className="whitespace-pre-line">{order.customerNote}</dd>
                </div>
              )}
            </dl>
          </section>

          <section
            aria-labelledby="notes"
            className="rounded-lg border border-line bg-surface px-5 py-4"
          >
            <h2 id="notes" className="text-lg">
              Internal notes
            </h2>
            <div className="mt-3">
              <AddNoteForm orderId={order.id} />
            </div>
            {order.notes.length > 0 && (
              <ul className="mt-4 grid gap-3 border-t border-line pt-4 text-sm">
                {order.notes.map((n) => (
                  <li key={n.id}>
                    <p className="whitespace-pre-line">{n.body}</p>
                    <p className="mt-0.5 text-xs text-slate">
                      {n.admin?.name ?? "Admin"} ·{" "}
                      <span className="font-mono">{formatDateTime(n.createdAt)}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
