import Link from "next/link";
import { getNavCategories } from "@/server/catalog/queries";
import { CartButton } from "./cart-button";
import { MobileNav } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";

/** Sticky header: wordmark, primary nav, track order, theme and cart (Requirement 2.1, 2.3). */
export async function SiteHeader() {
  const categories = await getNavCategories();
  const links = [
    ...categories.map((c) => ({ href: `/category/${c.slug}`, label: c.name })),
    { href: "/shop", label: "Shop all" },
    { href: "/track-order", label: "Track order" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur-sm supports-[backdrop-filter]:bg-bg/85">
      <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-4 px-4 sm:px-6 lg:gap-10 lg:px-12">
        <MobileNav links={links} />
        <Link href="/" className="font-heading text-xl font-bold tracking-[-0.02em] text-ivory">
          KromaKeys
        </Link>
        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-7 text-sm">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-slate transition-colors hover:text-ivory">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <CartButton />
        </div>
      </div>
    </header>
  );
}
