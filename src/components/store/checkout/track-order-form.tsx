"use client";

import { Check, Loader2 } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { trackOrder, type TrackState } from "@/actions/tracking";
import { Field, fieldAria } from "@/components/admin/field";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { cn } from "@/lib/utils";

/** Lookup form and result panel. The result lives only in this page's state (Requirement 11.7). */
export function TrackOrderForm() {
  const [state, action, pending] = useActionState<TrackState, FormData>(trackOrder, {
    status: "idle",
  });
  const [values, setValues] = useState({ orderNumber: "", phone: "" });
  const result = useRef<HTMLDivElement>(null);
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  useEffect(() => {
    if (state.status === "found" || (state.status === "error" && !state.fieldErrors))
      result.current?.focus();
    else if (state.status === "error")
      document.getElementById(errors.orderNumber ? "orderNumber" : "phone")?.focus();
    // Only on a new result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
      <form action={action} noValidate className="grid content-start gap-5">
        <Field
          id="orderNumber"
          label="Order number"
          required
          hint="From your confirmation page, like KK-2027-0042."
          error={errors.orderNumber}
        >
          <Input
            {...fieldAria("orderNumber", errors.orderNumber, true)}
            name="orderNumber"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={values.orderNumber}
            onChange={(e) => setValues((v) => ({ ...v, orderNumber: e.target.value }))}
            maxLength={30}
            className="h-11 font-mono uppercase"
          />
        </Field>
        <Field
          id="phone"
          label="Mobile number"
          required
          hint="The number you used when ordering."
          error={errors.phone}
        >
          <Input
            {...fieldAria("phone", errors.phone, true)}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={values.phone}
            onChange={(e) => setValues((v) => ({ ...v, phone: e.target.value }))}
            maxLength={20}
            className="h-11 font-mono"
          />
        </Field>
        <button
          type="submit"
          disabled={pending}
          className="keycap inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-violet px-6 font-medium text-on-violet hover:bg-violet-hover disabled:opacity-80"
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {pending ? "Looking up…" : "Track order"}
        </button>
      </form>

      <div ref={result} tabIndex={-1} aria-live="polite" className="outline-none">
        {state.status === "error" && !state.fieldErrors && (
          <p role="alert" className="rounded-lg border border-line bg-surface px-5 py-4 text-ivory">
            {state.message}
          </p>
        )}
        {state.status === "found" && <TrackingResult order={state.order} />}
        {state.status === "idle" && (
          <p className="rounded-lg border border-dashed border-line-strong px-5 py-10 text-center text-sm text-slate">
            Your order’s progress shows here.
          </p>
        )}
      </div>
    </div>
  );
}

function TrackingResult({ order }: { order: Extract<TrackState, { status: "found" }>["order"] }) {
  const cancelled = order.status === "CANCELLED";
  const currentIndex = order.steps.findIndex((s) => s.status === order.status);
  return (
    <section aria-labelledby="track-result" className="rounded-lg border border-line bg-surface">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line px-5 py-4">
        <h2 id="track-result" className="font-mono text-xl">
          {order.orderNumber}
        </h2>
        <p className={cn("text-sm font-medium", cancelled ? "text-danger" : "text-violet-text")}>
          {ORDER_STATUS_LABEL[order.status]}
        </p>
      </div>

      {cancelled ? (
        <p className="px-5 py-5 text-ivory">
          This order was cancelled
          {order.cancelledAt ? (
            <>
              {" "}
              on <span className="font-mono">{formatDateTime(new Date(order.cancelledAt))}</span>
            </>
          ) : (
            ""
          )}
          . Call us if you didn’t expect this.
        </p>
      ) : (
        <ol className="grid gap-0 px-5 py-5">
          {order.steps.map((s, i) => {
            const reached = i <= currentIndex;
            return (
              <li key={s.status} className="relative flex gap-4 pb-5 last:pb-0">
                {i < order.steps.length - 1 && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-7 left-[0.6875rem] h-[calc(100%-1.5rem)] w-px",
                      i < currentIndex ? "bg-violet" : "bg-line",
                    )}
                  />
                )}
                <span
                  aria-hidden
                  className={cn(
                    "relative z-10 inline-flex size-6 shrink-0 items-center justify-center rounded-full border",
                    reached ? "border-violet bg-violet text-on-violet" : "border-line-strong bg-bg",
                  )}
                >
                  {reached && <Check className="size-3.5" />}
                </span>
                <div>
                  <p className={cn("text-sm", reached ? "text-ivory" : "text-slate")}>
                    {ORDER_STATUS_LABEL[s.status]}
                    <span className="sr-only">{reached ? ", done" : ", not yet"}</span>
                  </p>
                  {s.at && reached && (
                    <p className="font-mono text-xs text-slate">{formatDateTime(new Date(s.at))}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <ul className="border-t border-line px-5">
        {order.items.map((it, i) => (
          <li
            key={i}
            className="flex justify-between gap-4 border-b border-line py-3 text-sm last:border-0"
          >
            <span className="text-ivory">
              {it.name}{" "}
              <span className="text-slate">
                · {it.variantName} × {it.quantity}
              </span>
            </span>
            <span className="font-mono">{formatBDT(it.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between border-t border-line px-5 py-4 font-mono">
        <span className="font-sans text-slate">Total payable on delivery</span>
        <span className="text-ivory">{formatBDT(order.total)}</span>
      </p>
    </section>
  );
}
