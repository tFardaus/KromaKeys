"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatBDT } from "@/lib/money";
import { KEYCAP_MATERIAL_LABEL, KEYCAP_PROFILE_LABEL, SWITCH_TYPE_LABEL } from "@/lib/spec-labels";
import { cx } from "@/lib/cx";
import { toSearchParams, type CatalogQuery } from "@/server/catalog/params";
import type { Facets, NavCategory } from "@/server/catalog/queries";
import { FILTER_FORM_ID, useCatalog } from "./catalog-transition";

type Option = { value: string; label: string };

function fromQuery(q: CatalogQuery) {
  const lower = (xs: string[]) => xs.map((x) => x.toLowerCase());
  return {
    category: q.categorySlug ?? "",
    type: lower(q.switchTypes),
    profile: lower(q.profiles),
    material: lower(q.materials),
    min: q.priceMin === undefined ? "" : String(q.priceMin),
    max: q.priceMax === undefined ? "" : String(q.priceMax),
    instock: q.inStock,
  };
}

function CheckGroup({
  legend,
  name,
  options,
  selected,
  onToggle,
}: {
  legend: string;
  name: string;
  options: Option[];
  selected: string[];
  onToggle: (value: string, on: boolean) => void;
}) {
  if (options.length === 0) return null;
  return (
    <fieldset className="border-b border-line py-5">
      <legend className="float-left mb-3 w-full font-mono text-[0.6875rem] tracking-[0.08em] text-slate uppercase">
        {legend}
      </legend>
      <div className="clear-left grid gap-1">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-9 cursor-pointer items-center gap-3 text-sm text-ivory"
          >
            <input
              type="checkbox"
              name={name}
              value={o.value}
              checked={selected.includes(o.value)}
              onChange={(e) => onToggle(o.value, e.target.checked)}
              className="size-4 accent-[var(--kk-accent)]"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Catalog filters as a plain GET form, so they work without JavaScript (Requirement 4.6).
 * With JavaScript, each change replaces the URL in a transition, and below `lg` the form
 * becomes a slide-over panel opened from the toolbar (Requirement 4.5, 4.11).
 */
export function FilterPanel({
  path,
  query,
  facets,
  categories,
  activeCount,
}: {
  path: string;
  query: CatalogQuery;
  facets: Facets;
  /** /shop only */
  categories?: NavCategory[];
  activeCount: number;
}) {
  const { apply } = useCatalog();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  // Controlled inputs, reset whenever the URL changes (chips, Clear all, Back button).
  const queryKey = toSearchParams(query).toString();
  const [values, setValues] = useState(() => fromQuery(query));
  const [seenKey, setSeenKey] = useState(queryKey);
  if (seenKey !== queryKey) {
    setSeenKey(queryKey);
    setValues(fromQuery(query));
  }
  const toggle = (key: "type" | "profile" | "material") => (value: string, on: boolean) =>
    setValues((v) => ({
      ...v,
      [key]: on ? [...v[key], value] : v[key].filter((x) => x !== value),
    }));

  // Slide-over behaviour: focus inside, Escape closes, Tab stays in the panel.
  useEffect(() => {
    if (!open) return;
    const el = panel.current;
    const focusables = () =>
      Array.from(el?.querySelectorAll<HTMLElement>("button, input, select, a[href]") ?? []).filter(
        (n) => !n.hasAttribute("disabled"),
      );
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        opener.current?.focus();
      }
      if (e.key !== "Tab") return;
      const f = focusables();
      if (f.length === 0) return;
      const first = f[0]!;
      const last = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  const priceHint =
    facets.priceMin !== null && facets.priceMax !== null
      ? `${formatBDT(facets.priceMin)} to ${formatBDT(facets.priceMax)}`
      : null;

  return (
    <>
      <button
        ref={opener}
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="filter-panel"
        className="hidden h-10 items-center gap-2 rounded-lg border border-line px-3 text-sm text-ivory max-lg:js:inline-flex"
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        Filters
        {activeCount > 0 && <span className="font-mono text-violet-text">({activeCount})</span>}
      </button>

      {open && (
        <div
          aria-hidden
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <div
        id="filter-panel"
        ref={panel}
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        aria-label={open ? "Filters" : undefined}
        className={cx(
          "lg:block",
          open
            ? "fixed inset-y-0 left-0 z-50 w-[min(22rem,88vw)] animate-in overflow-y-auto border-r border-line bg-bg px-5 pb-6 duration-200 slide-in-from-left-10 lg:static lg:z-auto lg:w-auto lg:overflow-visible lg:border-0 lg:p-0"
            : "max-lg:js:hidden",
        )}
      >
        {open && (
          <div className="flex h-14 items-center justify-between border-b border-line lg:hidden">
            <p className="font-heading text-lg font-bold">Filters</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex size-10 items-center justify-center rounded-lg text-slate hover:text-ivory"
              aria-label="Close filters"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        )}

        <form
          id={FILTER_FORM_ID}
          method="get"
          action={path}
          onChange={(e) => {
            const t = e.target as unknown as HTMLInputElement;
            // Price fields apply on blur or Enter, not on every keystroke.
            if (t.type === "checkbox" || t.type === "radio") apply();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            apply();
            setOpen(false);
          }}
        >
          {categories && categories.length > 0 && (
            <fieldset className="border-b border-line py-5">
              <legend className="float-left mb-3 w-full font-mono text-[0.6875rem] tracking-[0.08em] text-slate uppercase">
                Category
              </legend>
              <div className="clear-left grid gap-1">
                {[{ slug: "", name: "All categories" }, ...categories].map((c) => (
                  <label
                    key={c.slug || "all"}
                    className="flex min-h-9 cursor-pointer items-center gap-3 text-sm text-ivory"
                  >
                    <input
                      type="radio"
                      name="category"
                      value={c.slug}
                      checked={values.category === c.slug}
                      onChange={() => setValues((v) => ({ ...v, category: c.slug }))}
                      className="size-4 accent-[var(--kk-accent)]"
                    />
                    {c.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <CheckGroup
            legend="Switch type"
            name="type"
            selected={values.type}
            onToggle={toggle("type")}
            options={facets.switchTypes.map((v) => ({
              value: v.toLowerCase(),
              label: SWITCH_TYPE_LABEL[v],
            }))}
          />
          <CheckGroup
            legend="Keycap profile"
            name="profile"
            selected={values.profile}
            onToggle={toggle("profile")}
            options={facets.profiles.map((v) => ({
              value: v.toLowerCase(),
              label: KEYCAP_PROFILE_LABEL[v],
            }))}
          />
          <CheckGroup
            legend="Material"
            name="material"
            selected={values.material}
            onToggle={toggle("material")}
            options={facets.materials.map((v) => ({
              value: v.toLowerCase(),
              label: KEYCAP_MATERIAL_LABEL[v],
            }))}
          />

          <fieldset className="border-b border-line py-5">
            <legend className="float-left mb-3 w-full font-mono text-[0.6875rem] tracking-[0.08em] text-slate uppercase">
              Price (৳)
            </legend>
            <div className="clear-left grid grid-cols-2 gap-3">
              <label className="grid min-w-0 gap-1 text-xs text-slate">
                Min
                <input
                  type="number"
                  name="min"
                  inputMode="numeric"
                  min={0}
                  step={50}
                  value={values.min}
                  onChange={(e) => setValues((v) => ({ ...v, min: e.target.value }))}
                  onBlur={apply}
                  className="h-10 w-full min-w-0 rounded-sm border border-line-strong bg-surface px-2.5 font-mono text-sm text-ivory"
                />
              </label>
              <label className="grid min-w-0 gap-1 text-xs text-slate">
                Max
                <input
                  type="number"
                  name="max"
                  inputMode="numeric"
                  min={0}
                  step={50}
                  value={values.max}
                  onChange={(e) => setValues((v) => ({ ...v, max: e.target.value }))}
                  onBlur={apply}
                  className="h-10 w-full min-w-0 rounded-sm border border-line-strong bg-surface px-2.5 font-mono text-sm text-ivory"
                />
              </label>
            </div>
            {priceHint && (
              <p className="mt-2 font-mono text-xs text-slate">Range here: {priceHint}</p>
            )}
          </fieldset>

          <div className="border-b border-line py-5">
            <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm text-ivory">
              <input
                type="checkbox"
                name="instock"
                value="1"
                checked={values.instock}
                onChange={(e) => setValues((v) => ({ ...v, instock: e.target.checked }))}
                className="size-4 accent-[var(--kk-accent)]"
              />
              In stock only
            </label>
          </div>

          <div className="flex gap-3 pt-5">
            <button
              type="submit"
              className="keycap inline-flex h-11 flex-1 items-center justify-center rounded-lg bg-violet px-4 text-sm font-medium text-on-violet hover:bg-violet-hover"
            >
              Show results
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
