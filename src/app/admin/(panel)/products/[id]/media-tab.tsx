"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { Field, fieldAria } from "@/components/admin/field";
import { IMAGE_ACCEPT, uploadImage } from "@/components/admin/upload-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { MAX_IMAGES } from "@/schemas/product";
import { uid, type EditorImage, type EditorValues, type SetValues } from "./editor-types";

type Pending = { uid: string; name: string; progress: number };

export function MediaTab({
  productId,
  values,
  set,
  errors,
}: {
  productId: string;
  values: EditorValues;
  set: SetValues;
  errors: Record<string, string>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const images = values.images;
  const room = MAX_IMAGES - images.length - pending.length;

  const update = (next: EditorImage[]) => set({ images: next });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    update(next);
  };

  async function uploadFiles(files: File[]) {
    setUploadErrors([]);
    const batch = files.slice(0, Math.max(0, room));
    if (files.length > batch.length)
      setUploadErrors([`Only ${MAX_IMAGES} images per product. Some files were skipped.`]);
    const jobs = batch.map((f) => ({ uid: uid(), name: f.name, progress: 0, file: f }));
    setPending((p) => [...p, ...jobs.map((j) => ({ uid: j.uid, name: j.name, progress: 0 }))]);

    const results = await Promise.all(
      jobs.map(async (job) => {
        try {
          const img = await uploadImage(job.file, {
            scope: "products",
            ownerId: productId,
            onProgress: (progress) =>
              setPending((p) => p.map((x) => (x.uid === job.uid ? { ...x, progress } : x))),
          });
          return { ok: true as const, img, uid: job.uid };
        } catch (e) {
          return {
            ok: false as const,
            error: e instanceof Error ? e.message : "Upload failed.",
            uid: job.uid,
          };
        } finally {
          setPending((p) => p.filter((x) => x.uid !== job.uid));
        }
      }),
    );
    const added: EditorImage[] = results.flatMap((r) =>
      r.ok ? [{ ...r.img, alt: "", uid: r.uid }] : [],
    );
    const failed = results.flatMap((r) => (r.ok ? [] : [r.error]));
    // Functional update: the user may have edited alt text while uploads ran.
    if (added.length) set((prev) => ({ images: [...prev.images, ...added] }));
    if (failed.length) setUploadErrors((e) => [...e, ...failed]);
  }

  return (
    <section className="grid gap-5 rounded-lg border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base">Images</h2>
          <p className="text-sm text-slate">
            Square photos look best. The first image is the main one. Drag to reorder, or use the
            arrows.
          </p>
        </div>
        <input
          ref={input}
          type="file"
          accept={IMAGE_ACCEPT}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) void uploadFiles(files);
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={room <= 0}
          onClick={() => input.current?.click()}
        >
          <ImagePlus aria-hidden />
          Upload images
        </Button>
      </div>

      {errors.images && (
        <p id="images" tabIndex={-1} className="text-sm text-danger" role="alert">
          {errors.images}
        </p>
      )}
      {uploadErrors.map((e, i) => (
        <p key={i} className="text-sm text-danger" role="alert">
          {e}
        </p>
      ))}

      {images.length === 0 && pending.length === 0 ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="grid h-48 place-items-center rounded-lg border border-dashed border-line-strong text-sm text-slate hover:border-violet-text hover:text-ivory"
        >
          Upload JPEG, PNG, WebP or AVIF images, up to 8 MB each
        </button>
      ) : (
        <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {images.map((img, i) => (
            <li
              key={img.uid}
              draggable
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) move(dragIndex, i);
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={cn(
                "grid gap-3 rounded-lg border border-line bg-bg p-3",
                dragIndex === i && "opacity-50",
                i === 0 && "border-violet-text/50",
              )}
            >
              <div className="relative aspect-square overflow-hidden rounded-md">
                <Image
                  src={img.url}
                  alt=""
                  fill
                  sizes="(min-width:1280px) 20vw, (min-width:640px) 40vw, 90vw"
                  className="object-cover"
                />
                {i === 0 && (
                  <span className="absolute top-2 left-2 rounded-sm bg-violet px-2 py-0.5 text-xs text-on-violet">
                    Main image
                  </span>
                )}
              </div>
              <Field
                id={`images.${i}.alt`}
                label="Alt text"
                required
                error={errors[`images.${i}.alt`]}
              >
                <Input
                  {...fieldAria(`images.${i}.alt`, errors[`images.${i}.alt`])}
                  value={img.alt}
                  maxLength={200}
                  placeholder={`${values.name || "Product"}, front view`}
                  onChange={(e) =>
                    update(images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))
                  }
                />
              </Field>
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Move earlier"
                  disabled={i === 0}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowLeft />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Move later"
                  disabled={i === images.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowRight />
                </Button>
                {i !== 0 && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => move(i, 0)}>
                    <Star aria-hidden /> Make main
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-auto text-danger"
                  onClick={() => update(images.filter((_, j) => j !== i))}
                >
                  <Trash2 aria-hidden /> Remove
                </Button>
              </div>
            </li>
          ))}
          {pending.map((p) => (
            <li
              key={p.uid}
              className="grid aspect-square place-items-center rounded-lg border border-dashed border-line-strong bg-bg p-3 text-sm text-slate"
            >
              <span className="inline-flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                <span className="max-w-40 truncate">{p.name}</span>
                <span className="font-mono">{Math.round(p.progress * 100)}%</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-xs text-slate">
        Removed images are deleted from storage when you save. Images are converted to WebP and
        location data is stripped.
      </p>
    </section>
  );
}
