"use client";

import Image from "next/image";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ImageData } from "@/server/catalog/queries";

/** Zoomed product image (Requirement 6.3), loaded on first zoom (see product-gallery.tsx). */
export default function ZoomDialog({
  image,
  name,
  open,
  onOpenChange,
}: {
  image: ImageData;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(90vw,56rem)] bg-surface p-2 sm:max-w-[min(90vw,56rem)]">
        <DialogTitle className="sr-only">{name}</DialogTitle>
        <DialogDescription className="sr-only">{image.alt}</DialogDescription>
        <div className="relative aspect-square w-full overflow-hidden rounded-md">
          <Image src={image.url} alt={image.alt} fill sizes="90vw" className="object-contain" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
