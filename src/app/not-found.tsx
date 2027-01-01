import Link from "next/link";
import { SiteFooter } from "@/components/store/site-footer";
import { SiteHeader } from "@/components/store/site-header";

export const metadata = { title: "Page not found" };

/**
 * Global 404 (Requirement 20.7). Rendered outside the store layout, so it adds the store
 * header and footer itself for the landmark structure (Requirement 2.6).
 */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main
        id="main"
        className="mx-auto grid w-full max-w-[90rem] flex-1 content-center px-4 py-16 sm:px-6 lg:px-12"
      >
        <p className="font-mono text-sm text-slate">Error 404 · No such lot</p>
        <h1 className="mt-3 max-w-[18ch] text-4xl leading-[1.05] tracking-[-0.035em] sm:text-6xl">
          This page isn’t in our records
        </h1>
        <p className="mt-4 max-w-[52ch] text-slate">
          The product may have sold out and been removed, or the link has a typo. Everything we
          stock is in the shop.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/shop"
            className="keycap inline-flex h-12 items-center rounded-lg bg-violet px-6 text-sm font-medium text-on-violet hover:bg-violet-hover"
          >
            Browse the shop
          </Link>
          <Link
            href="/"
            className="inline-flex h-12 items-center rounded-lg border border-line px-6 text-sm text-ivory"
          >
            Go to the homepage
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
