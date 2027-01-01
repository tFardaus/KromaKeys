"use client";

import { Field, fieldAria } from "@/components/admin/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { EditorValues, SetValues } from "./editor-types";

const selectCls = "h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm";

export function GeneralTab({
  values,
  set,
  errors,
  categories,
}: {
  values: EditorValues;
  set: SetValues;
  errors: Record<string, string>;
  categories: { id: string; name: string }[];
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="grid content-start gap-5 rounded-lg border border-line bg-surface p-5">
        <Field id="name" label="Name" required error={errors.name}>
          <Input
            {...fieldAria("name", errors.name)}
            value={values.name}
            maxLength={120}
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>
        <Field
          id="shortDescription"
          label="Short description"
          error={errors.shortDescription}
          hint="One or two sentences for cards, the hero and search snippets."
          counter={{ value: values.shortDescription.length, max: 300 }}
        >
          <Textarea
            {...fieldAria("shortDescription", errors.shortDescription, true)}
            value={values.shortDescription}
            rows={2}
            maxLength={300}
            onChange={(e) => set({ shortDescription: e.target.value })}
          />
        </Field>
        <Field
          id="description"
          label="Full description"
          required
          error={errors.description}
          hint="Markdown: ## for headings, - for lists, **bold**. HTML isn't rendered."
        >
          <Textarea
            {...fieldAria("description", errors.description, true)}
            value={values.description}
            rows={14}
            maxLength={10_000}
            className="font-mono text-sm"
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>
      </section>

      <div className="grid content-start gap-6">
        <section className="grid gap-5 rounded-lg border border-line bg-surface p-5">
          <Field
            id="status"
            label="Status"
            error={errors.status}
            hint="Only active products appear on the storefront."
          >
            <select
              {...fieldAria("status", errors.status, true)}
              value={values.status}
              className={selectCls}
              onChange={(e) => set({ status: e.target.value as EditorValues["status"] })}
            >
              <option value="DRAFT">Draft</option>
              <option value="ACTIVE">Active</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </Field>
          <Field
            id="type"
            label="Product type"
            error={errors.type}
            hint="Changing the type clears specs that don't apply."
          >
            <select
              {...fieldAria("type", errors.type, true)}
              value={values.type}
              className={selectCls}
              onChange={(e) => set({ type: e.target.value as EditorValues["type"] })}
            >
              <option value="SWITCH">Switch</option>
              <option value="KEYCAP">Keycap set</option>
              <option value="ACCESSORY">Accessory</option>
            </select>
          </Field>
          <Field id="categoryId" label="Category" required error={errors.categoryId}>
            <select
              {...fieldAria("categoryId", errors.categoryId)}
              value={values.categoryId}
              className={selectCls}
              onChange={(e) => set({ categoryId: e.target.value })}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            id="brand"
            label="Brand"
            required
            error={errors.brand}
            hint="The manufacturer, or KromaKeys for house products."
          >
            <Input
              {...fieldAria("brand", errors.brand, true)}
              value={values.brand}
              maxLength={60}
              onChange={(e) => set({ brand: e.target.value })}
            />
          </Field>
        </section>

        <section className="grid gap-4 rounded-lg border border-line bg-surface p-5">
          <Toggle
            id="isFeatured"
            label="Featured on homepage"
            hint="Shown in the Featured grid."
            checked={values.isFeatured}
            onChange={(v) => set({ isFeatured: v })}
          />
          <Toggle
            id="isHero"
            label="Homepage hero"
            hint="Only one product at a time. Turning this on replaces the current hero."
            checked={values.isHero}
            onChange={(v) => set({ isHero: v })}
          />
        </section>
      </div>
    </div>
  );
}

function Toggle({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <p className="text-xs text-slate">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
