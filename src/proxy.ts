import NextAuth from "next-auth";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { authConfig } from "@/auth.config";
import { slugExists } from "@/server/catalog/slug-index";
import { orderTokenExists } from "@/server/orders/queries";
import { logger } from "@/lib/logger";

/**
 * Optimistic admin gate (Requirement 12.3). It only checks that a valid session
 * cookie exists; requireAdmin() in every admin page and action is the real check.
 */
const { auth } = NextAuth(authConfig);

const adminGate = auth((req) => {
  const { pathname, search } = req.nextUrl;
  const isLogin = pathname === "/admin/login";

  if (!req.auth && !isLogin) {
    const url = new URL("/admin/login", req.nextUrl);
    url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }
  if (req.auth && isLogin) {
    return NextResponse.redirect(new URL("/admin", req.nextUrl));
  }
  return NextResponse.next();
});

const CATALOG = /^\/(product|category)\/([^/]+)\/?$/;
const ORDER = /^\/order\/([^/]+)\/?$/;

const notFound = (req: NextRequest) =>
  // Any unmatched path renders the global not-found page with status 404.
  NextResponse.rewrite(new URL("/404", req.nextUrl), { status: 404 });

export async function proxy(req: NextRequest, event: NextFetchEvent) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin")) {
    return adminGate(req, event as never);
  }

  // Unknown product or category slugs: answer 404 before the static shell streams with a 200.
  const match = CATALOG.exec(pathname);
  if (match) {
    const kind = match[1] === "product" ? "product" : "category";
    let slug: string;
    try {
      slug = decodeURIComponent(match[2]!);
    } catch {
      slug = "";
    }
    try {
      if (!(await slugExists(kind, slug))) {
        return notFound(req);
      }
    } catch (err) {
      // Database unreachable: let the page render and decide (it shows its own 404 or error).
      logger.warn("slug check failed", { error: err });
    }
  }
  // Unknown order confirmation links: same treatment (the page streams after the shell).
  const order = ORDER.exec(pathname);
  if (order) {
    try {
      if (!(await orderTokenExists(order[1]!))) return notFound(req);
    } catch (err) {
      logger.warn("order token check failed", { error: err });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/product/:slug", "/category/:slug", "/order/:token"],
};
