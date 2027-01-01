"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Field, fieldAria } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { MAX_VARIANTS } from "@/schemas/product";
import { uid, type EditorValues, type EditorVariant, type SetValues } from "./editor-types";

const AXES = [
  { value: "", label: "None (custom option)" },
  { value: "SIZE", label: "Size (pack size)" },
  { value: "COLOR", label: "Color" },
  { value: "PATTERN", label: "Pattern" },
  { value: "MATERIAL", label: "Material" },
] as const;

export function VariantsTab({
  values,
  set,
  errors,
}: {
  values: EditorValues;
  set: SetValues;
  errors: Record<string, string>;
}) {
  const variants = values.variants;
  const update = (i: number, patch: Partial<EditorVariant>) =>
    set((prev) => ({ variants: prev.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)) }));
  const move = (from: number, to: number) =>
    set((prev) => {
      const next = [...prev.variants];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item!);
      return { variants: next };
    });

  return (
    <div className="grid gap-6">
      <section className="grid gap-5 rounded-lg border border-line bg-surface p-5 sm:grid-cols-2">
        <Field
          id="variantLabel"
          label="Option label"
          required
          error={errors.variantLabel}
          hint='Shown above the selector, e.g. "Pack size" or "Kit".'
        >
          <Input
            {...fieldAria("variantLabel", errors.variantLabel, true)}
            value={values.variantLabel}
            maxLength={30}
            onChange={(e) => set({ variantLabel: e.target.value })}
          />
        </Field>
        <Field
          id="variantAxis"
          label="Variants differ by"
          hint="Used in search engine structured data."
        >
          <select
            {...fieldAria("variantAxis", undefined, true)}
            value={values.variantAxis ?? ""}
            onChange={(e) =>
              set({ variantAxis: (e.target.value || null) as EditorValues["variantAxis"] })
            }
            className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
          >
            {AXES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </Field>
      </section>

      {errors.variants && (
        <p id="variants" tabIndex={-1} className="text-sm text-danger" role="alert">
          {errors.variants}
        </p>
      )}

      <ol className="grid gap-4">
        {variants.map((v, i) => {
          const e = (k: string) => errors[`variants.${i}.${k}`];
          const base = `variants.${i}`;
          return (
            <li key={v.uid} className="grid gap-4 rounded-lg border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  Variant {i + 1}
                  {!v.isActive && <span className="ml-2 text-slate">(inactive)</span>}
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move up"
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move down"
                    disabled={i === variants.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-danger"
                    onClick={() =>
                      set((prev) => ({ variants: prev.variants.filter((_, j) => j !== i) }))
                    }
                    title={
                      v.orderCount > 0
                        ? "This variant is in past orders. Saving will deactivate it instead."
                        : undefined
                    }
                  >
                    <Trash2 aria-hidden />
                    {v.orderCount > 0 ? "Remove (will deactivate)" : "Remove"}
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <Field
                  id={`${base}.name`}
                  label="Name"
                  required
                  error={e("name")}
                  className="lg:col-span-2"
                >
                  <Input
                    {...fieldAria(`${base}.name`, e("name"))}
                    value={v.name}
                    maxLength={60}
                    placeholder="70 pcs"
                    onChange={(ev) => update(i, { name: ev.target.value })}
                  />
                </Field>
                <Field
                  id={`${base}.sku`}
                  label="SKU"
                  required
                  error={e("sku")}
                  className="lg:col-span-3"
                >
                  <Input
                    {...fieldAria(`${base}.sku`, e("sku"))}
                    value={v.sku}
                    maxLength={40}
                    className="font-mono uppercase"
                    placeholder="AKK-V3CYP-70"
                    onChange={(ev) => update(i, { sku: ev.target.value.toUpperCase() })}
                  />
                </Field>
                <Field id={`${base}.price`} label="Price (৳)" required error={e("price")}>
                  <Input
                    {...fieldAria(`${base}.price`, e("price"))}
                    value={v.price}
                    inputMode="numeric"
                    className="font-mono"
                    onChange={(ev) => update(i, { price: ev.target.value.replace(/[^\d]/g, "") })}
                  />
                </Field>
                <Field
                  id={`${base}.compareAtPrice`}
                  label="Compare-at (৳)"
                  error={e("compareAtPrice")}
                  hint="Optional"
                >
                  <Input
                    {...fieldAria(`${base}.compareAtPrice`, e("compareAtPrice"), true)}
                    value={v.compareAtPrice}
                    inputMode="numeric"
                    className="font-mono"
                    onChange={(ev) =>
                      update(i, { compareAtPrice: ev.target.value.replace(/[^\d]/g, "") })
                    }
                  />
                </Field>
                {v.id ? (
                  <div className="grid gap-1.5">
                    <p className="text-sm font-medium">Stock</p>
                    <p className="flex h-9 items-center font-mono">{v.stock}</p>
                    <Link
                      href={`/admin/inventory?q=${encodeURIComponent(v.sku)}`}
                      className="text-xs text-violet-text hover:underline"
                    >
                      Adjust in Inventory
                    </Link>
                  </div>
                ) : (
                  <Field id={`${base}.stock`} label="Starting stock" required error={e("stock")}>
                    <Input
                      {...fieldAria(`${base}.stock`, e("stock"))}
                      value={v.stock}
                      inputMode="numeric"
                      className="font-mono"
                      onChange={(ev) => update(i, { stock: ev.target.value.replace(/[^\d]/g, "") })}
                    />
                  </Field>
                )}
                <div className="flex items-center gap-3 lg:col-span-2">
                  <Switch
                    id={`${base}.isActive`}
                    checked={v.isActive}
                    onCheckedChange={(c) => update(i, { isActive: c })}
                  />
                  <label htmlFor={`${base}.isActive`} className="text-sm">
                    Available to buy
                  </label>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <Button
        type="button"
        variant="outline"
        className="justify-self-start"
        disabled={variants.length >= MAX_VARIANTS}
        onClick={() =>
          set((prev) => ({
            variants: [
              ...prev.variants,
              {
                uid: uid(),
                name: "",
                sku: "",
                price: "",
                compareAtPrice: "",
                stock: "0",
                isActive: true,
                orderCount: 0,
              },
            ],
          }))
        }
      >
        <Plus aria-hidden />
        Add variant
      </Button>
    </div>
  );
}
