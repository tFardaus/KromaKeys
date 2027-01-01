"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { clientIp, pseudonym } from "@/server/security/client";
import { hitRateLimit } from "@/server/security/rate-limit";

export type LoginState = { error?: string; email?: string };

/** Only same-site admin paths are allowed as post-login destinations (open-redirect guard). */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return /^\/admin(\/[^\s]*)?$/.test(next) &&
    !next.startsWith("//") &&
    !next.startsWith("/admin/login")
    ? next
    : "/admin";
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").slice(0, 254);
  // Per-IP cap on top of the per-account lockout. Skipped when no trusted client IP exists.
  const ip = await clientIp();
  if (ip !== "unknown" && !(await hitRateLimit(`login:${pseudonym(ip)}`, 30, 900)).allowed) {
    return { error: "Too many sign-in attempts. Wait a few minutes and try again.", email };
  }
  try {
    await signIn("credentials", {
      email,
      password: String(formData.get("password") ?? ""),
      redirectTo: safeNext(formData.get("next")),
    });
    return {};
  } catch (err) {
    if (err instanceof AuthError) {
      // One message for every failure, including lockout (Requirement 12.5).
      return { error: "Email or password is incorrect.", email };
    }
    throw err; // includes the redirect thrown on success
  }
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/admin/login" });
}
