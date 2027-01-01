"use client";

import Image from "next/image";
import { ZoomIn } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { ImageData } from "@/server/catalog/queries";

/**
 * Main image with its origin ticket, thumbnail switcher and a zoom dialog reachable by
 * pointer and keyboard (Requirement 6.2–6.3, 16.5).
 */
export function ProductGallery({
  images,
  name,
  ticket,
  priority = true,
}: {
  images: ImageData[];
  name: string;
  /** Origin ticket lines, e.g. [["Brand", "Akko"], ["SKU", "AKK-V3CYP"]] */
  ticket: [string, string][];
  priority?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const current = images[index];

  return (
    <div className="grid gap-3">
      <div className="relative aspect-square overflow-hidden rounded-lg border border-line bg-surface">
        {current ? (
          <button
            type="button"
            onClick={() => setZoom(true)}
            className="group absolute inset-0 cursor-zoom-in"
            aria-label={`Zoom image: ${current.alt}`}
          >
            <Image
              key={current.url}
              src={current.url}
              alt={current.alt}
              fill
              sizes="(min-width:1024px) 40vw, 100vw"
              priority={priority && index === 0}
              className="animate-in object-cover duration-300 fade-in-0"
            />
            <span className="absolute top-3 right-3 inline-flex size-9 items-center justify-center rounded-md border border-line bg-bg/90 text-slate opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <ZoomIn className="size-4" aria-hidden />
            </span>
          </button>
        ) : (
          <div className="grid h-full place-items-center text-sm text-slate">No photo yet</div>
        )}
        <dl className="pointer-events-none absolute bottom-3 left-3 grid grid-cols-[auto_auto] gap-x-2 rounded-sm border border-line bg-bg/95 px-2.5 py-1.5 font-mono text-[0.6875rem] leading-relaxed">
          {ticket.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-slate">{k}</dt>
              <dd className="text-ivory">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Product images">
          {images.map((img, i) => (
            <li key={img.url} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-current={i === index ? "true" : undefined}
                aria-label={`Show image ${i + 1} of ${images.length}`}
                className={cn(
                  "relative block size-16 overflow-hidden rounded-md border bg-surface sm:size-[4.5rem]",
                  i === index ? "border-violet" : "border-line hover:border-line-strong",
                )}
              >
                <Image src={img.url} alt="" fill sizes="72px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {current && (
        <Dialog open={zoom} onOpenChange={setZoom}>
          <DialogContent className="max-w-[min(90vw,56rem)] bg-surface p-2 sm:max-w-[min(90vw,56rem)]">
            <DialogTitle className="sr-only">{name}</DialogTitle>
            <DialogDescription className="sr-only">{current.alt}</DialogDescription>
            <div className="relative aspect-square w-full overflow-hidden rounded-md">
              <Image
                src={current.url}
                alt={current.alt}
                fill
                sizes="90vw"
                className="object-contain"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
