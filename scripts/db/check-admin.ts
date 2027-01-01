// Diagnostics: does SEED_ADMIN_PASSWORD verify against the stored hash? Prints no secrets.
//   npx tsx scripts/db/check-admin.ts
import { config } from "dotenv";
import { verify } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

config({ path: ".env.local", quiet: true });

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.delete("schema");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString(), max: 1 }, { schema: "kromakeys" }) });
  const email = process.env.SEED_ADMIN_EMAIL!.toLowerCase();
  const t0 = Date.now();
  const admin = await db.adminUser.findUnique({ where: { email } });
  const t1 = Date.now();
  if (!admin) {
    console.log("admin not found");
  } else {
    const ok = await verify(admin.passwordHash, process.env.SEED_ADMIN_PASSWORD!);
    console.log({
      found: true,
      passwordMatches: ok,
      failedLoginCount: admin.failedLoginCount,
      locked: admin.lockedUntil ? admin.lockedUntil > new Date() : false,
      queryMs: t1 - t0,
      verifyMs: Date.now() - t1,
    });
  }
  await db.$disconnect();
}
main();
