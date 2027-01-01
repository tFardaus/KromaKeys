/**
 * Idempotent seed (Requirement 27.4). Safe to run repeatedly:
 * records are matched by natural keys (slug, SKU, zone name, email) and only
 * created when missing, so admin edits and live stock are never overwritten.
 *
 *   npm run db:seed
 */
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "dotenv";
import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { createClient } from "@supabase/supabase-js";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { categories, deliveryZones, products, storeSettings, type SeedProduct } from "./seed/data";
import { renderBanner, renderProductImages } from "./seed/images";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required for seeding. See .env.example.`);
  return value;
}

// ---------------------------------------------------------------- database
const dbUrl = new URL(process.env.DIRECT_URL ?? required("DATABASE_URL"));
const schema = process.env.DB_SCHEMA ?? dbUrl.searchParams.get("schema") ?? "kromakeys";
dbUrl.searchParams.delete("schema");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: dbUrl.toString(), max: 2 }, { schema }),
});

// ---------------------------------------------------------------- storage
type Upload = (key: string, body: Buffer, contentType: string) => Promise<string>;

function createUploader(): Upload {
  if ((process.env.STORAGE_DRIVER ?? "local") === "supabase") {
    const client = createClient(required("SUPABASE_URL"), required("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const bucket = client.storage.from(process.env.SUPABASE_STORAGE_BUCKET ?? "kromakeys-media");
    return async (key, body, contentType) => {
      const { error } = await bucket.upload(key, body, {
        contentType,
        cacheControl: "31536000",
        upsert: true,
      });
      if (error) throw new Error(`Upload failed for ${key}: ${error.message}`);
      return bucket.getPublicUrl(key).data.publicUrl;
    };
  }
  const root = path.join(process.cwd(), "public", "uploads");
  return async (key, body) => {
    const file = path.join(root, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body);
    return `/uploads/${key}`;
  };
}

const upload = createUploader();
const randomId = () => randomBytes(6).toString("hex");

// ---------------------------------------------------------------- helpers
const VIEW_ALT: Record<SeedProduct["type"], [string, string, string]> = {
  SWITCH: ["single switch, front view", "switch from above, showing the stem", "three switches side by side"],
  KEYCAP: ["single keycap, side view", "keycaps from above, with the accent key", "three keycaps in a row"],
  ACCESSORY: ["product overview", "detail view", "with its case"],
};

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

async function seedCategories() {
  const bannerPalette = {
    keycaps: { body: "#1B1D24", detail: "#8B5CF6", glow: "#2A1F45" },
    switches: { body: "#F3E6B3", detail: "#E8C547", glow: "#3A3420" },
    accessories: { body: "#B8BCC6", detail: "#6D28D9", glow: "#24222E" },
  } as const;
  const bannerKind = { keycaps: "KEYCAP", switches: "SWITCH", accessories: "ACCESSORY" } as const;

  const ids: Record<string, string> = {};
  for (const c of categories) {
    const existing = await db.category.findUnique({ where: { slug: c.slug } });
    if (existing) {
      ids[c.slug] = existing.id;
      continue;
    }
    const banner = await renderBanner(bannerPalette[c.slug], bannerKind[c.slug]);
    const key = `categories/${c.slug}/${randomId()}.webp`;
    const url = await upload(key, banner.buffer, banner.contentType);
    const created = await db.category.create({
      data: {
        slug: c.slug,
        name: c.name,
        description: c.description,
        sortOrder: c.sortOrder,
        metaTitle: c.metaTitle,
        metaDescription: c.metaDescription,
        bannerUrl: url,
        bannerKey: key,
        bannerAlt: `${c.name} at KromaKeys`,
        bannerWidth: banner.width,
        bannerHeight: banner.height,
      },
    });
    ids[c.slug] = created.id;
    console.log(`  + category ${c.slug}`);
  }
  return ids;
}

async function seedProduct(p: SeedProduct, categoryId: string) {
  const existing = await db.product.findUnique({ where: { slug: p.slug }, select: { id: true } });
  if (existing) return false;

  const publishedAt = daysAgo(p.publishedDaysAgo);
  const priceFrom = Math.min(...p.variants.map((v) => v.price));

  const data: Prisma.ProductCreateInput = {
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    type: p.type,
    status: "ACTIVE",
    isFeatured: p.isFeatured ?? false,
    isHero: p.isHero ?? false,
    shortDescription: p.shortDescription,
    description: p.description,
    category: { connect: { id: categoryId } },
    switchType: p.type === "SWITCH" ? p.switchType : null,
    keycapProfile: p.type === "KEYCAP" ? p.keycapProfile : null,
    keycapMaterial: p.type === "KEYCAP" ? p.keycapMaterial : null,
    specs: p.specs as Prisma.InputJsonValue,
    variantLabel: p.variantLabel,
    variantAxis: p.variantAxis ?? null,
    priceFrom,
    metaTitle: p.metaTitle ?? null,
    metaDescription: p.metaDescription ?? null,
    publishedAt,
    createdAt: publishedAt,
  };

  // Render and upload images before the transaction so it stays short.
  const rendered = await renderProductImages(p.type, p.palette);
  const images = await Promise.all(
    rendered.map(async (img, position) => {
      const key = `products/${p.slug}/${randomId()}.webp`;
      const url = await upload(key, img.buffer, img.contentType);
      return {
        url,
        storageKey: key,
        alt: `${p.name}, ${VIEW_ALT[p.type][position]}`,
        width: img.width,
        height: img.height,
        position,
      };
    }),
  );

  await db.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: { ...data, images: { create: images } },
    });
    for (const [position, v] of p.variants.entries()) {
      const variant = await tx.productVariant.create({
        data: {
          productId: product.id,
          name: v.name,
          sku: v.sku,
          price: v.price,
          compareAtPrice: v.compareAtPrice ?? null,
          stock: v.stock,
          position,
        },
      });
      await tx.stockMovement.create({
        data: {
          variantId: variant.id,
          delta: v.stock,
          stockAfter: v.stock,
          reason: "INITIAL",
          note: "Seed data",
        },
      });
    }
  });
  return true;
}

async function seedZonesAndSettings() {
  for (const z of deliveryZones) {
    await db.deliveryZone.upsert({ where: { name: z.name }, update: {}, create: z });
  }
  await db.storeSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1, ...storeSettings } });
}

async function seedAdmin() {
  const email = required("SEED_ADMIN_EMAIL").toLowerCase();
  const password = required("SEED_ADMIN_PASSWORD");
  if (password.length < 12) throw new Error("SEED_ADMIN_PASSWORD must be at least 12 characters.");

  const existing = await db.adminUser.findUnique({ where: { email } });
  if (existing) return false;
  await db.adminUser.create({
    data: {
      email,
      name: process.env.SEED_ADMIN_NAME?.trim() || "Store Admin",
      // Argon2id with OWASP-recommended parameters (19 MiB, 2 iterations).
      passwordHash: await hash(password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 }),
    },
  });
  return true;
}

async function main() {
  console.log(`Seeding schema "${schema}"…`);
  const categoryIds = await seedCategories();

  let created = 0;
  for (const p of products) {
    if (await seedProduct(p, categoryIds[p.categorySlug]!)) {
      created++;
      console.log(`  + product ${p.slug}`);
    }
  }

  await seedZonesAndSettings();
  const adminCreated = await seedAdmin();

  console.log(
    `Done. ${created} new products, ${products.length - created} already present. Admin ${
      adminCreated ? "created" : "already present"
    }.`,
  );
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
