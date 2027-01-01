// Creates the public-read image bucket if it doesn't exist (tasks.md 2.1). Idempotent.
//   npx tsx scripts/db/create-bucket.ts
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucket = process.env.SUPABASE_STORAGE_BUCKET ?? "kromakeys-media";
if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");

const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const options = {
  public: true,
  fileSizeLimit: "8MB",
  allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
};

async function main() {
  const { data: existing } = await client.storage.getBucket(bucket);
  const { error } = existing
    ? await client.storage.updateBucket(bucket, options)
    : await client.storage.createBucket(bucket, options);
  if (error) throw new Error(error.message);
  console.log(`${existing ? "Updated" : "Created"} bucket "${bucket}" (public read, 8 MB, images only).`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
