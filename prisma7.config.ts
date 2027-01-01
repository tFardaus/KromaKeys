// Prisma 7 CLI config. Named prisma7.config.ts so it never clashes with the Prisma 8 format.
// The CLI (migrate, seed, studio) uses DIRECT_URL: the Supabase session pooler on port 5432.
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
