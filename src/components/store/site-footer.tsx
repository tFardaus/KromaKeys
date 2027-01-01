import Link from "next/link";
import { getNavCategories, getSettings } from "@/server/catalog/queries";

/** Footer with navigation, contact details and social links when configured (Requirement 2.5). */
export async function SiteFooter() {
  const [categories, settings] = await Promise.all([getNavCategories(), getSettings()]);
  const hasContact = settings.contactPhone || settings.contactEmail || settings.contactAddress;

  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid max-w-[90rem] gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-12">
        <div className="max-w-xs">
          <p className="font-heading text-xl font-bold tracking-[-0.02em] text-ivory">KromaKeys</p>
          <p className="mt-3 text-sm text-slate">
            Keycaps, switches and accessories for mechanical keyboards, sourced direct from the
            brands. Cash on delivery across Bangladesh.
          </p>
        </div>

        <nav aria-label="Shop">
          <h2 className="font-mono text-xs font-medium tracking-[0.08em] text-slate uppercase">
            Shop
          </h2>
          <ul className="mt-4 grid gap-2.5 text-sm">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/category/${c.slug}`} className="text-ivory hover:underline">
                  {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/shop" className="text-ivory hover:underline">
                Shop all
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Help">
          <h2 className="font-mono text-xs font-medium tracking-[0.08em] text-slate uppercase">
            Help
          </h2>
          <ul className="mt-4 grid gap-2.5 text-sm">
            <li>
              <Link href="/track-order" className="text-ivory hover:underline">
                Track your order
              </Link>
            </li>
            <li>
              <Link href="/about" className="text-ivory hover:underline">
                About KromaKeys
              </Link>
            </li>
          </ul>
        </nav>

        {(hasContact || settings.social.length > 0) && (
          <div>
            <h2 className="font-mono text-xs font-medium tracking-[0.08em] text-slate uppercase">
              Contact
            </h2>
            <address className="mt-4 grid gap-2.5 text-sm not-italic">
              {settings.contactPhone && (
                <a
                  href={`tel:${settings.contactPhone}`}
                  className="font-mono text-ivory hover:underline"
                >
                  {settings.contactPhone}
                </a>
              )}
              {settings.contactEmail && (
                <a href={`mailto:${settings.contactEmail}`} className="text-ivory hover:underline">
                  {settings.contactEmail}
                </a>
              )}
              {settings.contactAddress && (
                <span className="text-slate">{settings.contactAddress}</span>
              )}
            </address>
            {settings.social.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {settings.social.map((s) => (
                  <li key={s.url}>
                    <a
                      href={s.url}
                      rel="noopener noreferrer"
                      target="_blank"
                      className="text-ivory hover:underline"
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <p className="mx-auto max-w-[90rem] border-t border-line px-4 py-5 text-xs text-slate sm:px-6 lg:px-12">
        © KromaKeys. Prices in Bangladeshi Taka (BDT).
      </p>
    </footer>
  );
}
