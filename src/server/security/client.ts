import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/lib/env";

/** Client IP from the platform's trusted header (first hop of x-forwarded-for on Vercel). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip")?.trim() || "unknown";
}

/** Keyed hash for rate-limit keys, so IPs and phone numbers are never stored in clear. */
export function pseudonym(value: string): string {
  return createHash("sha256")
    .update(`${env.AUTH_SECRET}:${value}`)
    .digest("base64url")
    .slice(0, 24);
}
