import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/lib/env";

/**
 * Client IP. On Vercel the platform sets x-forwarded-for, so its first hop is trusted.
 * Elsewhere that header is client-controlled, so only x-real-ip (set by a reverse proxy) is used.
 * Returns "unknown" when no trusted value exists; callers must skip per-IP limits then,
 * otherwise every visitor would share one bucket.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = process.env.VERCEL
    ? h.get("x-forwarded-for")?.split(",")[0]?.trim()
    : undefined;
  return forwarded || h.get("x-real-ip")?.trim() || "unknown";
}

/** Keyed hash for rate-limit keys, so IPs and phone numbers are never stored in clear. */
export function pseudonym(value: string): string {
  return createHash("sha256")
    .update(`${env.AUTH_SECRET}:${value}`)
    .digest("base64url")
    .slice(0, 24);
}
