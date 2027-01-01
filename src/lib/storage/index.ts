import "server-only";
import { env } from "@/lib/env";
import { createLocalDriver } from "./local";
import { createSupabaseDriver } from "./supabase";
import type { StorageDriver } from "./types";

export type { StorageDriver } from "./types";

let driver: StorageDriver | undefined;

/** The configured storage driver (STORAGE_DRIVER=local | supabase). */
export function storage(): StorageDriver {
  driver ??=
    env.STORAGE_DRIVER === "supabase"
      ? createSupabaseDriver({
          url: env.SUPABASE_URL!,
          serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY!,
          bucket: env.SUPABASE_STORAGE_BUCKET,
        })
      : createLocalDriver();
  return driver;
}
