import "server-only";
import { createClient } from "@supabase/supabase-js";
import { assertSafeKey, type StorageDriver } from "./types";

/**
 * Supabase Storage driver. Uses the service role key, so it must only ever run on the server.
 * The bucket is public-read; uploaded keys are random and never overwritten.
 */
export function createSupabaseDriver(opts: {
  url: string;
  serviceRoleKey: string;
  bucket: string;
}): StorageDriver {
  const client = createClient(opts.url, opts.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const bucket = client.storage.from(opts.bucket);

  return {
    async put(key, body, contentType) {
      assertSafeKey(key);
      const { error } = await bucket.upload(key, body, {
        contentType,
        cacheControl: "31536000", // keys are immutable
        upsert: false,
      });
      if (error) throw new Error(`Storage upload failed for ${key}: ${error.message}`);
      return { url: bucket.getPublicUrl(key).data.publicUrl };
    },
    async delete(key) {
      assertSafeKey(key);
      const { error } = await bucket.remove([key]);
      if (error) throw new Error(`Storage delete failed for ${key}: ${error.message}`);
    },
  };
}
