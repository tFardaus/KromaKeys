import "server-only";
import { z } from "zod";

/**
 * Server-side secrets and infrastructure settings, validated on first import.
 * Fails fast with the names of missing or invalid variables.
 * Public, non-secret settings (site URL, indexing) live in src/lib/site.ts.
 */
const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    DB_SCHEMA: z
      .string()
      .regex(/^[a-z_][a-z0-9_]*$/)
      .default("kromakeys"),

    AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),

    STORAGE_DRIVER: z.enum(["local", "supabase"]).default("local"),
    SUPABASE_URL: z.url().optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
    SUPABASE_STORAGE_BUCKET: z.string().min(3).default("kromakeys-media"),
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_DRIVER !== "supabase") return;
    for (const key of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"] as const) {
      if (!env[key]) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: "required when STORAGE_DRIVER=supabase",
        });
      }
    }
  });

function load() {
  const parsed = schema.safeParse(process.env);
  if (parsed.success) return parsed.data;
  const problems = parsed.error.issues
    .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
    .join("\n");
  throw new Error(`Invalid environment variables:\n${problems}\nSee .env.example.`);
}

export const env = load();
