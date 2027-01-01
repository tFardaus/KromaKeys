"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, fieldAria } from "./field";
import { IMAGE_ACCEPT, uploadImage, type UploadedImage } from "./upload-image";

export type ImageValue = (UploadedImage & { alt: string }) | null;

/** One image with required alt text (category banners). */
export function SingleImageField({
  label,
  value,
  onChange,
  scope,
  ownerId,
  errors,
  aspect = "aspect-[40/21]",
}: {
  label: string;
  value: ImageValue;
  onChange: (v: ImageValue) => void;
  scope: "products" | "categories";
  ownerId: string;
  errors: Record<string, string>;
  aspect?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File) {
    setError(null);
    setProgress(0);
    try {
      const uploaded = await uploadImage(file, { scope, ownerId, onProgress: setProgress });
      onChange({ ...uploaded, alt: value?.alt ?? "" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm font-medium">{label}</p>
      <div
        className={`relative overflow-hidden rounded-lg border border-dashed border-line-strong bg-bg ${aspect}`}
      >
        {value ? (
          <Image src={value.url} alt={value.alt || ""} fill sizes="(min-width: 1024px) 40vw, 90vw" className="object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-sm text-slate">No image yet</div>
        )}
        {progress !== null && (
          <div className="absolute inset-0 grid place-items-center bg-bg/70 font-mono text-sm">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" aria-hidden /> {Math.round(progress * 100)}%
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          ref={input}
          type="file"
          accept={IMAGE_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void pick(f);
            e.target.value = "";
          }}
        />
        <Button type="button" variant="outline" onClick={() => input.current?.click()} disabled={progress !== null}>
          <ImagePlus aria-hidden />
          {value ? "Replace image" : "Upload image"}
        </Button>
        {value && (
          <Button type="button" variant="ghost" onClick={() => onChange(null)}>
            <Trash2 aria-hidden />
            Remove
          </Button>
        )}
      </div>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {value && (
        <Field id="bannerAlt" label="Alt text" required error={errors["banner.alt"]} hint="Describe what the image shows.">
          <Input
            {...fieldAria("bannerAlt", errors["banner.alt"], true)}
            value={value.alt}
            onChange={(e) => onChange({ ...value, alt: e.target.value })}
            maxLength={200}
          />
        </Field>
      )}
    </div>
  );
}
