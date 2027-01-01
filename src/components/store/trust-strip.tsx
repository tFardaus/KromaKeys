import { formatBDT } from "@/lib/money";
import { getActiveZones } from "@/server/catalog/queries";

/**
 * The docket's header strip: where the goods come from and how payment and delivery work.
 * Claims are the owner's (brief Requirement 3.4, PRODUCT.md); fees come from Delivery Zones.
 * On phones it shortens to one line; the detail appears from `sm` up.
 */
export async function TrustStrip() {
  const zones = await getActiveZones();
  return (
    <section aria-label="How KromaKeys works" className="border-b border-line">
      <ul className="mx-auto flex max-w-[90rem] items-center gap-x-4 overflow-hidden px-4 py-2.5 text-xs whitespace-nowrap text-slate sm:flex-wrap sm:gap-x-8 sm:gap-y-1 sm:px-6 lg:px-12">
        <li>
          <strong className="font-medium text-ivory">Authentic</strong>
          <span className="hidden sm:inline">, sourced direct from the brands</span>
        </li>
        <li>
          <strong className="font-medium text-ivory">Quality checked</strong>
        </li>
        <li>
          <strong className="font-medium text-ivory">Cash on delivery</strong>
          {zones.length > 0 && (
            <span className="hidden font-mono sm:inline">
              {" "}
              ·{" "}
              {zones.map((z, i) => (
                <span key={z.id}>
                  {i > 0 && " · "}
                  {z.name} {formatBDT(z.fee)}
                </span>
              ))}
            </span>
          )}
        </li>
      </ul>
    </section>
  );
}
