import type { NextAuthConfig } from "next-auth";

/**
 * Auth.js settings shared by the full config (src/lib/auth.ts) and the proxy.
 * No database or native modules here, so the proxy bundle stays small.
 */
export const ADMIN_SESSION_MAX_AGE = 8 * 60 * 60; // 8 hours (Requirement 12.7)

export const authConfig = {
  // Vercel and `next start` behind a trusted host header.
  trustHost: true,
  session: { strategy: "jwt", maxAge: ADMIN_SESSION_MAX_AGE },
  jwt: { maxAge: ADMIN_SESSION_MAX_AGE },
  pages: { signIn: "/admin/login" },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
} satisfies NextAuthConfig;
