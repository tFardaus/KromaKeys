import type { z } from "zod";

/** Typed result returned by every Server Action (design.md "Request flows"). */
export type FieldErrors = Record<string, string>;

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; message: string; fieldErrors?: FieldErrors };

export const ok = <T = undefined>(data?: T, message?: string): ActionResult<T> => ({
  ok: true,
  data: data as T,
  message,
});

export const fail = (message: string, fieldErrors?: FieldErrors): ActionResult<never> => ({
  ok: false,
  message,
  fieldErrors,
});

/** First message per field, keyed by dotted path ("variants.0.sku"). */
export function zodFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "_form";
    out[key] ??= issue.message;
  }
  return out;
}

export function invalid(error: z.ZodError): ActionResult<never> {
  return fail("Some fields need attention.", zodFieldErrors(error));
}

/** Prisma unique-constraint violation (P2002), with the offending fields when available. */
export function uniqueViolation(err: unknown): string[] | null {
  if (typeof err !== "object" || err === null) return null;
  const e = err as { code?: string; meta?: { target?: unknown; driverAdapterError?: unknown } };
  if (e.code !== "P2002") return null;
  const target = e.meta?.target;
  if (Array.isArray(target)) return target.map(String);
  if (typeof target === "string") return [target];
  // Driver adapters report the constraint inside driverAdapterError.cause
  const cause = (e.meta?.driverAdapterError as { cause?: { constraint?: { fields?: string[] } } })
    ?.cause;
  return cause?.constraint?.fields?.map((f) => f.replace(/"/g, "")) ?? [];
}
