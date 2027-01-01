import "server-only";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertSafeKey, type StorageDriver } from "./types";

/**
 * Development-only driver: writes to public/uploads and serves from /uploads.
 * `next start` doesn't serve files added to public/ after the build, so use the
 * supabase driver for any deployed environment.
 */
export function createLocalDriver(): StorageDriver {
  const root = path.join(process.cwd(), "public", "uploads");

  return {
    async put(key, body) {
      assertSafeKey(key);
      const file = path.join(root, key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, body);
      return { url: `/uploads/${key}` };
    },
    async delete(key) {
      assertSafeKey(key);
      await rm(path.join(root, key), { force: true });
    },
  };
}
