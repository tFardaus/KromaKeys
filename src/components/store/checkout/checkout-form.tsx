"use client";

import Image from "next/image";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { placeOrderAction, type CheckoutState } from "@/actions/checkout";
import { Field, fieldAria } from "@/components/admin/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatBDT } from "@/lib/money";
import { cx } from "@/lib/cx";
import type { ZoneData } from "@/server/catalog/queries";
import { cartSubtotal, useCart } from "@/stores/cart";
import { reconcileCart } from "@/stores/cart-reconcile";

const FIELD_ORDER = [
  "customerName",
  "customerPhone",
  "shippingAddress",
  "deliveryZoneId",
  "customerNote",
] as const;

/** True once the saved cart has been read from localStorage. */
function useCartHydrated() {
  return useSyncExternalStore(
    (cb) => useCart.persist.onFinishHydration(cb),
    () => useCart.persist.hasHydrated(),
    () => false,
  );
}

/**
 * Guest COD checkout (Requirement 8). Inputs are controlled so a server error never wipes
 * what the customer typed. Prices shown here are a preview; the server recomputes them.
 */
export function CheckoutForm({ zones }: { zones: ZoneData[] }) {
  const hydrated = useCartHydrated();
  const lines = useCart((s) => s.lines);
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  const [state, formAction, pending] = useActionState<CheckoutState, FormData>(placeOrderAction, {
    status: "idle",
  });
  const [values, setValues] = useState({
    customerName: "",
    customerPhone: "",
    shippingAddress: "",
    deliveryZoneId: zones.length === 1 ? zones[0]!.id : "",
    customerNote: "",
  });
  const [notes, setNotes] = useState<string[]>([]);
  const refreshed = useRef(false);

  // Refresh prices and stock once the saved cart has loaded (Requirement 7.5).
  useEffect(() => {
    if (!hydrated || refreshed.current) return;
    refreshed.current = true;
    reconcileCart()
      .then(setNotes)
      .catch(() => {});
  }, [hydrated]);

  // Move focus to the first invalid field after a failed submit (Requirement 8.4).
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  useEffect(() => {
    if (state.status !== "error") return;
    const first = FIELD_ORDER.find((k) => state.fieldErrors?.[k]);
    const el = first
      ? document.getElementById(
          first === "deliveryZoneId" ? `zone-${values.deliveryZoneId || zones[0]?.id}` : first,
        )
      : document.getElementById("checkout-error");
    el?.focus();
    // Only on a new result, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const set = (k: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [k]: e.target.value }));

  const zone = zones.find((z) => z.id === values.deliveryZoneId);
  const subtotal = cartSubtotal(lines);

  if (state.status === "received") {
    return (
      <div className="border border-line px-6 py-14 text-center" role="status">
        <h2 className="text-2xl">Thanks, we’ve received your request</h2>
        <p className="mx-auto mt-2 max-w-md text-slate">
          We’ll be in touch by phone if we need anything else.
        </p>
      </div>
    );
  }

  if (!hydrated) {
    return (
      <p className="inline-flex items-center gap-2 py-10 text-slate" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your cart…
      </p>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="border border-line px-6 py-14 text-center">
        <h2 className="text-2xl">Your cart is empty</h2>
        <p className="mx-auto mt-2 max-w-md text-slate">
          Add something from the shop, then come back to check out.
        </p>
        <Link
          href="/shop"
          className="keycap mt-6 inline-flex h-11 items-center rounded-lg bg-violet px-5 text-sm font-medium text-on-violet hover:bg-violet-hover"
        >
          Browse the shop
        </Link>
      </div>
    );
  }

  const shortages = state.status === "error" ? (state.shortages ?? []) : [];
  const unavailable = state.status === "error" ? (state.unavailable ?? []) : [];

  return (
    <form
      action={formAction}
      noValidate
      className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14"
    >
      <div className="grid content-start gap-8">
        {state.status === "error" && (
          <div
            id="checkout-error"
            tabIndex={-1}
            role="alert"
            className="rounded-lg border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-ivory"
          >
            <p>{state.message}</p>
            {shortages.length > 0 && (
              <>
                <ul className="mt-2 grid gap-1 font-mono text-xs">
                  {shortages.map((s) => (
                    <li key={s.variantId}>
                      {s.name}: you asked for {s.requested},{" "}
                      {s.available === 0 ? "none left" : `${s.available} left`}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    for (const s of shortages) {
                      if (s.available > 0) setQuantity(s.variantId, s.available);
                      else remove(s.variantId);
                    }
                  }}
                  className="mt-3 inline-flex h-9 items-center rounded-md border border-line bg-bg px-3 text-sm text-ivory hover:border-line-strong"
                >
                  Update cart to available quantity
                </button>
              </>
            )}
            {unavailable.length > 0 && (
              <>
                <ul className="mt-2 grid gap-1 font-mono text-xs">
                  {unavailable.map((u) => (
                    <li key={u.variantId}>{u.name}: no longer available</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => unavailable.forEach((u) => remove(u.variantId))}
                  className="mt-3 inline-flex h-9 items-center rounded-md border border-line bg-bg px-3 text-sm text-ivory hover:border-line-strong"
                >
                  Remove unavailable items
                </button>
              </>
            )}
          </div>
        )}

        <fieldset className="grid gap-5">
          <legend className="mb-4 font-heading text-xl font-bold">Contact and delivery</legend>
          <Field id="customerName" label="Full name" required error={errors.customerName}>
            <Input
              {...fieldAria("customerName", errors.customerName)}
              name="customerName"
              autoComplete="name"
              value={values.customerName}
              onChange={set("customerName")}
              maxLength={80}
              className="h-11"
            />
          </Field>
          <Field
            id="customerPhone"
            label="Mobile number"
            required
            hint="We’ll call this number to confirm your order."
            error={errors.customerPhone}
          >
            <Input
              {...fieldAria("customerPhone", errors.customerPhone, true)}
              name="customerPhone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="01712345678"
              value={values.customerPhone}
              onChange={set("customerPhone")}
              maxLength={20}
              className="h-11 font-mono"
            />
          </Field>
          <Field
            id="shippingAddress"
            label="Full address"
            required
            hint="House, road, area, city."
            error={errors.shippingAddress}
            counter={{ value: values.shippingAddress.length, max: 300 }}
          >
            <Textarea
              {...fieldAria("shippingAddress", errors.shippingAddress, true)}
              name="shippingAddress"
              autoComplete="street-address"
              rows={3}
              value={values.shippingAddress}
              onChange={set("shippingAddress")}
              maxLength={300}
            />
          </Field>
        </fieldset>

        <fieldset
          className="grid gap-3"
          aria-describedby={errors.deliveryZoneId ? "deliveryZoneId-error" : undefined}
          aria-invalid={errors.deliveryZoneId ? true : undefined}
        >
          <legend className="mb-4 font-heading text-xl font-bold">Delivery zone</legend>
          {zones.map((z) => {
            const active = values.deliveryZoneId === z.id;
            return (
              <label
                key={z.id}
                className={cx(
                  "flex cursor-pointer items-center justify-between gap-4 rounded-lg border px-4 py-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-violet-text",
                  active
                    ? "border-violet bg-violet/[0.06]"
                    : "border-line hover:border-line-strong",
                )}
              >
                <span className="flex items-center gap-3">
                  <input
                    id={`zone-${z.id}`}
                    type="radio"
                    name="deliveryZoneId"
                    value={z.id}
                    checked={active}
                    onChange={set("deliveryZoneId")}
                    className="size-4 accent-[var(--kk-accent)]"
                  />
                  <span>
                    <span className="block text-ivory">{z.name}</span>
                    {z.estimate && (
                      <span className="block text-xs text-slate">Usually {z.estimate}</span>
                    )}
                  </span>
                </span>
                <span className="font-mono text-ivory">{formatBDT(z.fee)}</span>
              </label>
            );
          })}
          {errors.deliveryZoneId && (
            <p id="deliveryZoneId-error" className="text-sm text-danger" role="alert">
              {errors.deliveryZoneId}
            </p>
          )}
        </fieldset>

        <Field
          id="customerNote"
          label="Order notes (optional)"
          hint="Landmarks, a good time to call, or anything else we should know."
          error={errors.customerNote}
          counter={{ value: values.customerNote.length, max: 500 }}
        >
          <Textarea
            {...fieldAria("customerNote", errors.customerNote, true)}
            name="customerNote"
            rows={2}
            value={values.customerNote}
            onChange={set("customerNote")}
            maxLength={500}
          />
        </Field>

        <fieldset className="grid gap-2">
          <legend className="mb-4 font-heading text-xl font-bold">Payment</legend>
          <p className="flex items-center justify-between rounded-lg border border-violet bg-violet/[0.06] px-4 py-3.5">
            <span className="text-ivory">Cash on delivery</span>
            <span className="text-xs text-slate">The only payment method</span>
          </p>
          <p className="text-sm text-slate">
            Pay the courier in cash when your order arrives. No card or mobile payment needed.
          </p>
        </fieldset>

        {/* Honeypot: hidden from people and assistive technology (Requirement 26.6). */}
        <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Company
            <input
              type="text"
              name="contact_pref"
              tabIndex={-1}
              autoComplete="off"
              defaultValue=""
            />
          </label>
        </div>
        <input
          type="hidden"
          name="items"
          value={JSON.stringify(
            lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
          )}
        />
      </div>

      <aside aria-labelledby="summary" className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-lg border border-line bg-surface">
          <h2 id="summary" className="border-b border-line px-5 py-4 text-xl">
            Order summary
          </h2>
          {notes.length > 0 && (
            <ul
              className="grid gap-1 border-b border-line px-5 py-3 text-sm text-warning"
              role="status"
            >
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
          <ul className="px-5">
            {lines.map((l) => (
              <li key={l.variantId} className="flex gap-3 border-b border-line py-3.5">
                <div className="relative size-12 shrink-0 overflow-hidden rounded-md border border-line bg-bg">
                  {l.image && (
                    <Image src={l.image.url} alt="" fill sizes="48px" className="object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ivory">{l.name}</p>
                  <p className="font-mono text-xs text-slate">
                    {l.variantName} · {l.quantity} × {formatBDT(l.price)}
                  </p>
                </div>
                <p className="font-mono text-sm text-ivory">{formatBDT(l.price * l.quantity)}</p>
              </li>
            ))}
          </ul>
          <dl className="grid gap-2 px-5 py-4 font-mono text-sm">
            <div className="flex justify-between">
              <dt className="font-sans text-slate">Subtotal</dt>
              <dd className="text-ivory">{formatBDT(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="font-sans text-slate">Delivery{zone ? `, ${zone.name}` : ""}</dt>
              <dd className="text-ivory">{zone ? formatBDT(zone.fee) : "Choose a zone"}</dd>
            </div>
            <div className="mt-2 flex items-baseline justify-between border-t border-line pt-3">
              <dt className="font-sans text-ivory">Total payable on delivery</dt>
              <dd className="text-xl text-ivory" aria-live="polite">
                {formatBDT(subtotal + (zone?.fee ?? 0))}
              </dd>
            </div>
          </dl>
          <div className="px-5 pb-5">
            <button
              type="submit"
              disabled={pending}
              className="keycap inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-violet px-6 font-medium text-on-violet hover:bg-violet-hover disabled:cursor-wait disabled:opacity-80"
            >
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {pending ? "Placing your order…" : "Place order"}
            </button>
            <p className="mt-3 text-xs text-slate">
              Final prices and stock are checked when you place the order.
            </p>
          </div>
        </div>
      </aside>
    </form>
  );
}
