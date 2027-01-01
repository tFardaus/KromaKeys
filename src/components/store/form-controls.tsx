import type * as React from "react";
import { cx } from "@/lib/cx";

/**
 * Storefront form controls. They look the same as the shadcn Input, Textarea and Label
 * used in the admin, but join classes with `cx` and use a native <label>, so checkout and
 * tracking don't ship tailwind-merge or Radix Label (first-load JS budget, Requirement 24).
 * Callers set the height; the base has none, so there is nothing to override.
 */
const CONTROL =
  "w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40";

export function StoreInput({ className, ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cx(CONTROL, "py-1", className)} {...props} />;
}

export function StoreTextarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cx(CONTROL, "flex field-sizing-content min-h-16 py-2", className)}
      {...props}
    />
  );
}

/** Label + control + hint/error, wired for assistive technology (Requirement 25.4). */
export function StoreField({
  id,
  label,
  hint,
  error,
  counter,
  required,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: React.ReactNode;
  error?: string;
  counter?: { value: number; max: number };
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const over = counter && counter.value > counter.max;
  return (
    <div className={cx("grid gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="flex items-center gap-2 text-sm leading-none font-medium">
          <span>
            {label}
            {required && (
              <span className="text-slate" aria-hidden>
                {" "}
                *
              </span>
            )}
          </span>
        </label>
        {counter && (
          <span
            className={cx("font-mono text-xs", over ? "text-warning" : "text-slate")}
            aria-live="polite"
          >
            {counter.value}/{counter.max}
          </span>
        )}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-slate">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export { fieldAria } from "@/lib/field-aria";
