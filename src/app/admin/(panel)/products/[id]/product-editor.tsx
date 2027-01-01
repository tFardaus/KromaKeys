"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteProduct, saveProduct } from "@/actions/admin/products";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Field, fieldAria } from "@/components/admin/field";
import { SeoFields } from "@/components/admin/seo-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { zodFieldErrors } from "@/lib/action-result";
import { stripMarkdown } from "@/lib/seo/text";
import { slugify } from "@/lib/slug";
import { productSchema } from "@/schemas/product";
import { tabForError, type EditorValues, type SetValues, type TabId } from "./editor-types";
import { GeneralTab } from "./general-tab";
import { MediaTab } from "./media-tab";
import { SpecsTab } from "./specs-tab";
import { buildSpecs } from "./specs-config";
import { VariantsTab } from "./variants-tab";

const TABS: { id: TabId; label: string }[] = [
  { id: "general", label: "General" },
  { id: "media", label: "Media" },
  { id: "variants", label: "Variants" },
  { id: "specs", label: "Specs" },
  { id: "seo", label: "SEO" },
];

/** Last open tab per product, kept in memory across editor remounts in this browser tab. */
const lastTab = new Map<string, TabId>();

/** Editor state → the payload the server schema expects. */
function toPayload(v: EditorValues) {
  return {
    name: v.name,
    slug: v.slug,
    brand: v.brand,
    type: v.type,
    categoryId: v.categoryId,
    status: v.status,
    isFeatured: v.isFeatured,
    isHero: v.isHero,
    shortDescription: v.shortDescription,
    description: v.description,
    switchType: v.type === "SWITCH" ? v.switchType : null,
    keycapProfile: v.type === "KEYCAP" ? v.keycapProfile : null,
    keycapMaterial: v.type === "KEYCAP" ? v.keycapMaterial : null,
    specs: buildSpecs(v.type, v.specFields, v.customSpecs),
    variantLabel: v.variantLabel,
    variantAxis: v.variantAxis,
    images: v.images.map(({ id, url, key, width, height, alt }) => ({
      id,
      url,
      key,
      width,
      height,
      alt,
    })),
    variants: v.variants.map(({ id, name, sku, price, compareAtPrice, stock, isActive }) => ({
      id,
      name,
      sku,
      price,
      compareAtPrice,
      stock,
      isActive,
    })),
    metaTitle: v.metaTitle,
    metaDescription: v.metaDescription,
    ogImageUrl: v.ogImageUrl,
  };
}

export function ProductEditor({
  productId,
  initial,
  publishedSlug,
  categories,
  host,
}: {
  productId: string;
  initial: EditorValues;
  /** Slug currently live on the storefront, if the product is published */
  publishedSlug: string | null;
  categories: { id: string; name: string }[];
  host: string;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // The editor remounts after each save (fresh ids from the server); keep the open tab.
  const [tab, setTabState] = useState<TabId>(() => lastTab.get(productId) ?? "general");
  const [pending, start] = useTransition();
  const [dirty, setDirty] = useState(false);
  const setTab = useCallback(
    (t: TabId) => {
      lastTab.set(productId, t);
      setTabState(t);
    },
    [productId],
  );

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const set: SetValues = useCallback((patch) => {
    setDirty(true);
    setValues((prev) => ({ ...prev, ...(typeof patch === "function" ? patch(prev) : patch) }));
  }, []);

  const errorTabs = new Set(Object.keys(errors).map(tabForError));

  function showErrors(fe: Record<string, string>) {
    setErrors(fe);
    // Open the leftmost tab with an error, not whichever field the schema reported first.
    const keys = Object.keys(fe);
    const order = (k: string) => TABS.findIndex((t) => t.id === tabForError(k));
    const first = keys.reduce<string | undefined>(
      (best, k) => (best === undefined || order(k) < order(best) ? k : best),
      undefined,
    );
    if (!first) return;
    setTab(tabForError(first));
    // Focus after the tab panel renders
    requestAnimationFrame(() => document.getElementById(first)?.focus());
  }

  function save() {
    const payload = toPayload(values);
    const parsed = productSchema.safeParse(payload);
    if (!parsed.success) {
      showErrors(zodFieldErrors(parsed.error));
      toast.error("Some fields need attention.");
      return;
    }
    setErrors({});
    start(async () => {
      const res = await saveProduct(productId, payload);
      if (!res.ok) {
        showErrors(res.fieldErrors ?? {});
        toast.error(res.message);
        return;
      }
      setDirty(false);
      toast.success(res.message ?? "Saved.");
      for (const note of res.data.notes) toast.info(note, { duration: 8000 });
      router.refresh();
    });
  }

  const slugChangedWhilePublished = publishedSlug !== null && values.slug !== publishedSlug;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Tabs value={tab} onValueChange={(v) => setTab(v as TabId)}>
        <div className="sticky top-14 z-20 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-8 lg:px-8">
          <TabsList>
            {TABS.map((t) => (
              <TabsTrigger key={t.id} value={t.id} className="relative">
                {t.label}
                {errorTabs.has(t.id) && (
                  <>
                    <span className="ml-1.5 size-1.5 rounded-full bg-danger" aria-hidden />
                    <span className="sr-only"> (has errors)</span>
                  </>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex items-center gap-2">
            {publishedSlug && (
              <Button asChild variant="ghost" size="lg">
                <Link href={`/product/${publishedSlug}`} target="_blank">
                  <ExternalLink aria-hidden />
                  View
                </Link>
              </Button>
            )}
            <Button type="submit" size="lg" disabled={pending}>
              {pending && <Loader2 className="animate-spin" aria-hidden />}
              {pending ? "Saving…" : dirty ? "Save changes" : "Save"}
            </Button>
          </div>
        </div>

        <TabsContent value="general">
          <GeneralTab values={values} set={set} errors={errors} categories={categories} />
        </TabsContent>
        <TabsContent value="media">
          <MediaTab productId={productId} values={values} set={set} errors={errors} />
        </TabsContent>
        <TabsContent value="variants">
          <VariantsTab values={values} set={set} errors={errors} />
        </TabsContent>
        <TabsContent value="specs">
          <SpecsTab values={values} set={set} errors={errors} />
        </TabsContent>
        <TabsContent value="seo">
          <section className="grid gap-5 rounded-lg border border-line bg-surface p-5 lg:max-w-3xl">
            <Field
              id="slug"
              label="URL slug"
              required
              error={errors.slug}
              hint={
                slugChangedWhilePublished
                  ? `Warning: links to /product/${publishedSlug} will stop working after you save.`
                  : `Page address: /product/${values.slug || "…"}`
              }
            >
              <div className="flex gap-2">
                <Input
                  {...fieldAria("slug", errors.slug, true)}
                  value={values.slug}
                  maxLength={80}
                  className="font-mono"
                  onChange={(e) => set({ slug: e.target.value.toLowerCase() })}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => set({ slug: slugify(values.name) })}
                >
                  From name
                </Button>
              </div>
            </Field>
            {slugChangedWhilePublished && (
              <p
                className="rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-warning"
                role="status"
              >
                This product is live. Changing its slug breaks existing links and search results
                until search engines recrawl it.
              </p>
            )}
            <SeoFields
              host={host}
              path={`/product/${values.slug}`}
              values={values}
              errors={errors}
              onChange={set}
              fallbackTitle={`${values.name || "Product"} | KromaKeys`}
              fallbackDescription={values.shortDescription || stripMarkdown(values.description)}
            />
          </section>
        </TabsContent>
      </Tabs>

      <div className="mt-10 border-t border-line pt-6">
        <ConfirmButton
          trigger={
            <Button type="button" variant="destructive" disabled={pending}>
              <Trash2 aria-hidden />
              Delete product
            </Button>
          }
          title="Delete this product?"
          description="If it appears in past orders it will be archived instead, so order history stays intact. Otherwise it is deleted with its images."
          confirmLabel="Delete product"
          onConfirm={async () => {
            const res = await deleteProduct(productId);
            if (!res.ok) {
              toast.error(res.message);
              return;
            }
            toast.success(res.message ?? "Deleted.");
            if (res.data.archived) router.refresh();
            else router.replace("/admin/products");
          }}
        />
      </div>
    </form>
  );
}
