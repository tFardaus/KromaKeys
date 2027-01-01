import "server-only";
import sharp, { type Metadata } from "sharp";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // Requirement 16.1
const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp", "heif"]); // heif covers AVIF
const MAX_DIMENSION = 2400;
const MAX_INPUT_PIXELS = 40_000_000; // stops small files that decompress to huge bitmaps

export class ImageRejected extends Error {
  constructor(
    message: string,
    readonly status: 413 | 415 | 422,
  ) {
    super(message);
  }
}

/**
 * Validates an upload by its content (not its name or declared type), applies EXIF
 * orientation, strips all metadata including GPS (Requirement 16.6), caps the size,
 * and re-encodes to WebP. Returns pixel dimensions for layout reservation (16.2).
 */
export async function processUpload(input: Buffer) {
  if (input.byteLength > MAX_UPLOAD_BYTES) {
    throw new ImageRejected("Images must be 8 MB or smaller.", 413);
  }

  let meta: Metadata;
  try {
    meta = await sharp(input, { failOn: "error", limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    throw new ImageRejected("This file isn't a readable image. Use JPEG, PNG, WebP or AVIF.", 415);
  }
  if (!meta.format || !ACCEPTED_FORMATS.has(meta.format)) {
    throw new ImageRejected("Use a JPEG, PNG, WebP or AVIF image.", 415);
  }
  if ((meta.width ?? 0) < 200 || (meta.height ?? 0) < 200) {
    throw new ImageRejected("Images must be at least 200 × 200 pixels.", 422);
  }

  // sharp drops EXIF/XMP/IPTC unless .keepMetadata() is called.
  const { data, info } = await sharp(input, { failOn: "error", limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .resize({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 86 })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    width: info.width,
    height: info.height,
    contentType: "image/webp" as const,
  };
}
