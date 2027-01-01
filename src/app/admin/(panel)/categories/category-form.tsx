"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteCategory, saveCategory } from "@/actions/admin/categories";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Field, fieldAria } from "@/components/admin/field";
import { SeoFields } from "@/components/admin/seo-fields";
import { SingleImageField, type ImageValue } from "@/components/admin/single-image-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { zodFieldErrors } from "@/lib/action-result";
import { stripMarkdown } from "@/lib/seo/text";
import { slugify } from "@/lib/slug";
import { categorySchema } from "@/schemas/category";

export type CategoryFormValues = {
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  banner: ImageValue;
  metaTitle: string;
  metaDescription: string;
  ogImageUrl: string;
};

function focusFirstError(errors: Record<string, string>) {
  const first = Object.keys(errors)[0];
  if (!first) return;
  const id = first === "banner.alt" ? "bannerAlt" : first;
  document.getElementById(id)?.focus();
}

export function CategoryForm({
  categoryId,
  initial,
  productCount = 0,
  host,
  uploadOwnerId,
}: {
  uploadOwnerId?: string;
  categoryId: string | null;
  initial: CategoryFormValues;
  productCount?: number;
  host: string;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [slugTouched, setSlugTouched] = useState(categoryId !== null);
  const [pending, start] = useTransition();
  // Uploads before the category exists go under a temporary id generated on the server.
  const ownerId = categoryId ?? uploadOwnerId ?? "tmpcategory";

  const set = (patch: Partial<CategoryFormValues>) => setValues((v) => ({ ...v, ...patch }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = categorySchema.safeParse(values);
    if (!parsed.success) {
      const fe = zodFieldErrors(parsed.error);
      setErrors(fe);
      focusFirstError(fe);
      return;
    }
    setErrors({});
    start(async () => {
      const res = await saveCategory(categoryId, values);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        focusFirstError(res.fieldErrors ?? {});
        toast.error(res.message);
        return;
      }
      toast.success(res.message ?? "Saved.");
      if (categoryId === null) router.replace(`/admin/categories/${res.data.id}`);
      else router.refresh();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="grid content-start gap-6">
        <section className="grid gap-5 rounded-lg border border-line bg-surface p-5">
          <h2 className="text-base">Details</h2>
          <Field id="name" label="Name" required error={errors.name}>
            <Input
              {...fieldAria("name", errors.name)}
              value={values.name}
              maxLength={60}
              onChange={(e) =>
                set({
                  name: e.target.value,
                  ...(slugTouched ? {} : { slug: slugify(e.target.value) }),
                })
              }
            />
          </Field>
          <Field
            id="slug"
            label="URL slug"
            required
            error={errors.slug}
            hint={`Page address: /category/${values.slug || "…"}`}
          >
            <Input
              {...fieldAria("slug", errors.slug, true)}
              value={values.slug}
              className="font-mono"
              maxLength={80}
              onChange={(e) => {
                setSlugTouched(true);
                set({ slug: e.target.value.toLowerCase() });
              }}
            />
          </Field>
          <Field
            id="description"
            label="Description"
            error={errors.description}
            hint="Shown at the top of the category page."
          >
            <Textarea
              {...fieldAria("description", errors.description, true)}
              value={values.description}
              rows={4}
              maxLength={1000}
              onChange={(e) => set({ description: e.target.value })}
            />
          </Field>
        </section>

        <section className="grid gap-5 rounded-lg border border-line bg-surface p-5">
          <h2 className="text-base">Search and sharing</h2>
          <SeoFields
            host={host}
            path={`/category/${values.slug}`}
            values={values}
            errors={errors}
            onChange={set}
            fallbackTitle={`${values.name || "Category"} | KromaKeys`}
            fallbackDescription={stripMarkdown(values.description)}
          />
        </section>
      </div>

      <div className="grid content-start gap-6">
        <section className="grid gap-5 rounded-lg border border-line bg-surface p-5">
          <h2 className="text-base">Visibility</h2>
          <div className="flex items-center justify-between gap-4">
            <div>
              <label htmlFor="isActive" className="text-sm font-medium">
                Show on storefront
              </label>
              <p className="text-xs text-slate">Hidden categories return a 404 page.</p>
            </div>
            <Switch
              id="isActive"
              checked={values.isActive}
              onCheckedChange={(v) => set({ isActive: v })}
            />
          </div>
          <Field
            id="sortOrder"
            label="Sort order"
            error={errors.sortOrder}
            hint="Lower numbers appear first in navigation."
          >
            <Input
              {...fieldAria("sortOrder", errors.sortOrder, true)}
              type="number"
              min={0}
              max={999}
              className="font-mono"
              value={values.sortOrder}
              onChange={(e) => set({ sortOrder: Number(e.target.value) })}
            />
          </Field>
        </section>

        <section className="rounded-lg border border-line bg-surface p-5">
          <SingleImageField
            label="Banner image"
            value={values.banner}
            onChange={(banner) => set({ banner })}
            scope="categories"
            ownerId={ownerId}
            errors={errors}
          />
        </section>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="lg" disabled={pending} className="flex-1">
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            {categoryId ? "Save category" : "Create category"}
          </Button>
          {categoryId && (
            <ConfirmButton
              trigger={
                <Button type="button" variant="destructive" size="lg" disabled={pending}>
                  <Trash2 aria-hidden />
                  Delete
                </Button>
              }
              title="Delete this category?"
              description={
                productCount > 0
                  ? `It has ${productCount} products. Move them to another category first; deletion will be blocked until then.`
                  : "The category page will return a 404. This can't be undone."
              }
              confirmLabel="Delete category"
              onConfirm={async () => {
                const res = await deleteCategory(categoryId);
                if (!res.ok) {
                  toast.error(res.message);
                  return;
                }
                toast.success(res.message ?? "Deleted.");
                router.replace("/admin/categories");
              }}
            />
          )}
        </div>
      </div>
    </form>
  );
}
