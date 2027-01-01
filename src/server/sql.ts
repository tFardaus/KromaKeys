import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { env } from "@/lib/env";

/**
 * Schema-qualified table identifier for raw SQL, e.g. "kromakeys"."ProductVariant".
 * DB_SCHEMA is validated against /^[a-z_][a-z0-9_]*$/ and table names are literals,
 * so nothing user-controlled reaches Prisma.raw.
 */
type Table =
  "ProductVariant" | "Product" | "Category" | "Order" | "OrderCounter" | "RateLimitBucket";

export function table(name: Table): Prisma.Sql {
  return Prisma.raw(`"${env.DB_SCHEMA}"."${name}"`);
}
