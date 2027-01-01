"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useMemo, useTransition } from "react";
import { parseCatalogParams, toSearchParams } from "@/server/catalog/params";

export const FILTER_FORM_ID = "catalog-filters";

type Ctx = { pending: boolean; apply: () => void };
const CatalogCtx = createContext<Ctx>({ pending: false, apply: () => {} });

/**
 * Shares one navigation transition between the filter form, the sort select and the results,
 * so the results show a pending state while the server renders (design.md "Filter UX").
 */
export function CatalogTransition({
  path,
  allowCategory,
  children,
}: {
  path: string;
  allowCategory: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const apply = useCallback(() => {
    const form = document.getElementById(FILTER_FORM_ID) as HTMLFormElement | null;
    if (!form) return;
    const raw: Record<string, string[]> = {};
    for (const [k, v] of new FormData(form)) {
      if (typeof v === "string" && v !== "") (raw[k] ??= []).push(v);
    }
    // Normalise through the same parser the server uses, so URLs stay canonical. Page resets.
    const qs = toSearchParams({
      ...parseCatalogParams(raw, { allowCategory }),
      page: 1,
    }).toString();
    start(() => router.replace(qs ? `${path}?${qs}` : path, { scroll: false }));
  }, [allowCategory, path, router]);

  const value = useMemo(() => ({ pending, apply }), [pending, apply]);
  return <CatalogCtx value={value}>{children}</CatalogCtx>;
}

export const useCatalog = () => use(CatalogCtx);

/** Results region: marked busy and dimmed while new results render. */
export function PendingRegion({ children }: { children: React.ReactNode }) {
  const { pending } = useCatalog();
  return (
    <div
      aria-busy={pending}
      className={pending ? "opacity-60 transition-opacity duration-200" : "transition-opacity"}
    >
      {children}
    </div>
  );
}
