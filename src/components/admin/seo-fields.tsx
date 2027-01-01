"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { META_DESCRIPTION_MAX, META_TITLE_MAX, truncateAtWord } from "@/lib/seo/text";
import { Field, fieldAria } from "./field";

export type SeoValues = { metaTitle: string; metaDescription: string; ogImageUrl: string };

/** Meta title/description with live counts and a search result preview (Requirement 14.4, 15.8). */
export function SeoFields({
  values,
  onChange,
  errors,
  fallbackTitle,
  fallbackDescription,
  path,
  host,
}: {
  /** Site host shown in the preview, passed from the server (e.g. "kromakeys.com"). */
  host: string;
  values: SeoValues;
  onChange: (patch: Partial<SeoValues>) => void;
  errors: Record<string, string>;
  fallbackTitle: string;
  fallbackDescription: string;
  path: string;
}) {
  const previewTitle = truncateAtWord(values.metaTitle || fallbackTitle, META_TITLE_MAX);
  const previewDescription = truncateAtWord(
    values.metaDescription || fallbackDescription || "Add a description to control this snippet.",
    META_DESCRIPTION_MAX,
  );
  return (
    <div className="grid gap-5">
      <Field
        id="metaTitle"
        label="Meta title"
        hint={`Leave empty to use “${truncateAtWord(fallbackTitle, META_TITLE_MAX)}”.`}
        error={errors.metaTitle}
        counter={{ value: values.metaTitle.length, max: META_TITLE_MAX }}
      >
        <Input
          {...fieldAria("metaTitle", errors.metaTitle, true)}
          value={values.metaTitle}
          onChange={(e) => onChange({ metaTitle: e.target.value })}
          maxLength={120}
        />
      </Field>
      <Field
        id="metaDescription"
        label="Meta description"
        hint="Leave empty to use the start of the description."
        error={errors.metaDescription}
        counter={{ value: values.metaDescription.length, max: META_DESCRIPTION_MAX }}
      >
        <Textarea
          {...fieldAria("metaDescription", errors.metaDescription, true)}
          value={values.metaDescription}
          onChange={(e) => onChange({ metaDescription: e.target.value })}
          rows={3}
          maxLength={320}
        />
      </Field>
      <Field
        id="ogImageUrl"
        label="Social share image URL"
        hint="Optional. Leave empty to use the main image."
        error={errors.ogImageUrl}
      >
        <Input
          {...fieldAria("ogImageUrl", errors.ogImageUrl, true)}
          value={values.ogImageUrl}
          onChange={(e) => onChange({ ogImageUrl: e.target.value })}
          inputMode="url"
          placeholder="https://"
        />
      </Field>

      <div>
        <p className="mb-2 text-sm text-slate">Search result preview</p>
        <div className="rounded-lg border border-line bg-bg p-4">
          <p className="truncate text-xs text-slate">
            {host}
            {path}
          </p>
          <p className="mt-1 text-lg leading-snug text-[#A8C7FA]">{previewTitle}</p>
          <p className="mt-1 line-clamp-2 text-sm text-slate">{previewDescription}</p>
        </div>
      </div>
    </div>
  );
}
