import "server-only";
import { hash, verify } from "@node-rs/argon2";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { authConfig } from "@/auth.config";
import { db } from "@/lib/db";

/** Argon2id, OWASP parameters (19 MiB, 2 iterations, 1 lane). Requirement 12.2. */
const ARGON2 = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2);
}

// Verified against when the email is unknown, so response time doesn't reveal which emails exist.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hash("kromakeys-timing-equalizer", ARGON2));

const credentialsSchema = z.object({
  email: z
    .email()
    .max(254)
    .transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1).max(256),
});

class InvalidLogin extends CredentialsSignin {
  code = "invalid";
}

async function authorizeAdmin(raw: unknown) {
  const parsed = credentialsSchema.safeParse(raw);
  if (!parsed.success) throw new InvalidLogin();
  const { email, password } = parsed.data;

  const admin = await db.adminUser.findUnique({ where: { email } });
  if (!admin) {
    await verify(await getDummyHash(), password).catch(() => false);
    throw new InvalidLogin();
  }

  const now = new Date();
  if (admin.lockedUntil && admin.lockedUntil > now) {
    // Same generic message while locked (Requirement 12.5–12.6).
    throw new InvalidLogin();
  }

  const ok = await verify(admin.passwordHash, password).catch(() => false);
  if (!ok) {
    // Atomic increment so parallel attempts can't slip under the limit.
    const { failedLoginCount } = await db.adminUser.update({
      where: { id: admin.id },
      data: { failedLoginCount: { increment: 1 } },
      select: { failedLoginCount: true },
    });
    if (failedLoginCount >= MAX_FAILED_LOGINS) {
      await db.adminUser.update({
        where: { id: admin.id },
        data: { failedLoginCount: 0, lockedUntil: new Date(now.getTime() + LOCKOUT_MS) },
      });
    }
    throw new InvalidLogin();
  }

  await db.adminUser.update({
    where: { id: admin.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: now },
  });
  return { id: admin.id, email: admin.email, name: admin.name };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      authorize: authorizeAdmin,
    }),
  ],
});

export type AdminSession = { id: string; email: string; name: string };

/**
 * The security boundary for the Admin Panel (Requirement 12.4).
 * Call at the top of every admin Server Action, route handler and data read.
 * Re-checks the database so a deleted admin loses access immediately.
 */
export const requireAdmin = cache(async (): Promise<AdminSession> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) redirect("/admin/login");
  const admin = await db.adminUser.findUnique({
    where: { id },
    select: { id: true, email: true, name: true },
  });
  if (!admin) redirect("/admin/login");
  return admin;
});

/** For route handlers: returns null instead of redirecting. */
export async function getAdmin(): Promise<AdminSession | null> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return db.adminUser.findUnique({ where: { id }, select: { id: true, email: true, name: true } });
}
