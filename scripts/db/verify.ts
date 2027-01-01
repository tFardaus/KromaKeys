// Phase 1 checkpoint checks (tasks.md 5). Read-only.
//   npx tsx scripts/db/verify.ts
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

config({ path: ".env.local", quiet: true });

async function main() {
  const results: [string, boolean, string][] = [];

  // 1. Runtime connection: transaction pooler (6543) as kromakeys_app, like src/lib/db.ts.
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.delete("schema");
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url.toString(), max: 1 }, { schema: "kromakeys" }),
  });
  const products = await db.product.count({ where: { status: "ACTIVE" } });
  const hero = await db.product.findFirst({ where: { isHero: true }, include: { images: true } });
  results.push(["Pooled runtime connection reads the catalog", products > 0, `${products} active products`]);

  // 2. A CHECK constraint rejects negative stock even when the app would allow it.
  const variant = await db.productVariant.findFirstOrThrow({ select: { id: true } });
  let rejected = false;
  try {
    await db.productVariant.update({ where: { id: variant.id }, data: { stock: -1 } });
  } catch {
    rejected = true;
  }
  results.push(["Database rejects negative stock", rejected, "variant_stock_nonneg"]);
  await db.$disconnect();

  // 3. Supabase Data API can't reach the kromakeys schema with the public key.
  const keysRes = await fetch(`${process.env.SUPABASE_URL}/rest/v1/Product?select=id&limit=1`, {
    headers: {
      apikey: process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
      "Accept-Profile": "kromakeys",
    },
  });
  const body = await keysRes.text();
  results.push([
    "Data API refuses the kromakeys schema",
    !keysRes.ok,
    `HTTP ${keysRes.status} ${body.slice(0, 90).replace(/\s+/g, " ")}`,
  ]);

  // 4. Seed images are publicly served from the bucket.
  const imageUrl = hero?.images[0]?.url ?? "";
  const img = await fetch(imageUrl, { method: "HEAD" });
  results.push([
    "Product image is publicly readable",
    img.ok && (img.headers.get("content-type") ?? "").includes("image/webp"),
    `HTTP ${img.status} ${img.headers.get("content-type")}`,
  ]);

  for (const [name, ok, detail] of results) console.log(`${ok ? "PASS" : "FAIL"}  ${name}  (${detail})`);
  if (results.some(([, ok]) => !ok)) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
