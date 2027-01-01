import "server-only";
import { db } from "@/lib/db";
import { table } from "@/server/sql";

/**
 * Fixed-window counter in Postgres (design.md "Security"). One atomic upsert per hit, so
 * concurrent requests can't slip past the limit. Keys never contain raw PII: callers pass
 * a hashed or coarse identifier.
 */
export async function hitRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean }> {
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO ${table("RateLimitBucket")} ("key", "windowStart", "count")
    VALUES (${key}, now(), 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN ${table("RateLimitBucket")}."windowStart" < now() - make_interval(secs => ${windowSeconds}) THEN 1
        ELSE ${table("RateLimitBucket")}."count" + 1 END,
      "windowStart" = CASE
        WHEN ${table("RateLimitBucket")}."windowStart" < now() - make_interval(secs => ${windowSeconds}) THEN now()
        ELSE ${table("RateLimitBucket")}."windowStart" END
    RETURNING "count"`;
  // Prune buckets older than a day on write (design.md); cheap on a small table.
  await db.$executeRaw`DELETE FROM ${table("RateLimitBucket")} WHERE "windowStart" < now() - interval '24 hours'`;
  return { allowed: (rows[0]?.count ?? 1) <= limit };
}
