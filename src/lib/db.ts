import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/lib/env";

function createClient() {
  // Strip Prisma's ?schema= param: node-postgres doesn't understand it.
  // The schema is passed to the adapter instead.
  const url = new URL(env.DATABASE_URL);
  url.searchParams.delete("schema");

  const adapter = new PrismaPg(
    {
      connectionString: url.toString(),
      // Supavisor transaction mode: keep the per-instance pool small.
      max: env.NODE_ENV === "production" ? 5 : 3,
    },
    { schema: env.DB_SCHEMA },
  );
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** One PrismaClient per server process (reused across hot reloads in development). */
export const db = globalForPrisma.prisma ?? createClient();

if (env.NODE_ENV !== "production") globalForPrisma.prisma = db;
