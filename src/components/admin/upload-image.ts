"use client";

export type UploadedImage = { url: string; key: string; width: number; height: number };

const ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/avif"];
export const IMAGE_ACCEPT = ACCEPT.join(",");

/** Uploads one image to /api/admin/uploads, reporting progress from 0 to 1. */
export function uploadImage(
  file: File,
  opts: { scope: "products" | "categories"; ownerId: string; onProgress?: (p: number) => void },
): Promise<UploadedImage> {
  if (file.size > 8 * 1024 * 1024) {
    return Promise.reject(new Error(`${file.name} is larger than 8 MB.`));
  }
  const body = new FormData();
  body.set("file", file);
  body.set("scope", opts.scope);
  body.set("ownerId", opts.ownerId);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/uploads");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) opts.onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      const res = xhr.response as (UploadedImage & { error?: string }) | null;
      if (xhr.status >= 200 && xhr.status < 300 && res?.url) resolve(res);
      else reject(new Error(res?.error ?? `${file.name} couldn't be uploaded.`));
    };
    xhr.onerror = () => reject(new Error(`${file.name} couldn't be uploaded. Check your connection.`));
    xhr.send(body);
  });
}
