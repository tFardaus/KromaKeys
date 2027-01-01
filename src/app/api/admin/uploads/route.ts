import { randomBytes } from "node:crypto";
import { getAdmin } from "@/lib/auth";
import { storage } from "@/lib/storage";
import { ImageRejected, MAX_UPLOAD_BYTES, processUpload } from "@/server/media/process-image";
import { logger } from "@/lib/logger";

const SCOPES = new Set(["products", "categories"]);
const OWNER_ID = /^[a-z0-9]{8,40}$/;

/**
 * POST multipart/form-data: file, scope ("products" | "categories"), ownerId (record id).
 * Stores the processed image and returns { url, key, width, height }. The caller saves
 * the reference (with alt text) through a Server Action.
 */
export async function POST(request: Request) {
  const admin = await getAdmin();
  if (!admin) return Response.json({ error: "Sign in again to upload images." }, { status: 401 });

  const length = Number(request.headers.get("content-length"));
  if (!Number.isFinite(length) || length <= 0) {
    return Response.json({ error: "Upload one image file." }, { status: 411 });
  }
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) {
    return Response.json({ error: "Images must be 8 MB or smaller." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Upload one image file." }, { status: 400 });
  }

  const file = form.get("file");
  const scope = String(form.get("scope") ?? "");
  const ownerId = String(form.get("ownerId") ?? "");
  if (!(file instanceof File) || !SCOPES.has(scope) || !OWNER_ID.test(ownerId)) {
    return Response.json({ error: "Upload one image file." }, { status: 400 });
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return Response.json({ error: "Images must be 8 MB or smaller." }, { status: 413 });
  }
  try {
    const image = await processUpload(Buffer.from(await file.arrayBuffer()));
    const key = `${scope}/${ownerId}/${randomBytes(9).toString("base64url").toLowerCase()}.webp`;
    const { url } = await storage().put(key, image.buffer, image.contentType);
    return Response.json({ url, key, width: image.width, height: image.height });
  } catch (err) {
    if (err instanceof ImageRejected) {
      return Response.json({ error: err.message }, { status: err.status });
    }
    logger.error("upload failed", { error: err });
    return Response.json({ error: "The image couldn't be saved. Try again." }, { status: 500 });
  }
}
