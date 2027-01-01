"use client";

import { useState } from "react";
import type { SortKey } from "@/server/catalog/params";
import { FILTER_FORM_ID, useCatalog } from "./catalog-transition";

const OPTIONS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

/** Sort order, submitted with the filter form (the `form` attribute ties them together). */
export function SortSelect({ value }: { value: SortKey }) {
  const { apply } = useCatalog();
  // Controlled, and reset when the URL changes from elsewhere (Clear all, Back button).
  const [current, setCurrent] = useState(value);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setCurrent(value);
  }
  return (
    <label className="inline-flex items-center gap-2 text-sm text-slate">
      Sort
      <select
        name="sort"
        form={FILTER_FORM_ID}
        value={current}
        onChange={(e) => {
          setCurrent(e.target.value as SortKey);
          apply();
        }}
        className="h-10 rounded-lg border border-line bg-surface px-3 text-sm text-ivory"
      >
        {OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
