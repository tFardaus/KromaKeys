import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { JsonLd } from "./json-ld";

export type Crumb = { name: string; path: string };

/** Visible trail plus matching BreadcrumbList JSON-LD (Requirement 6.13, 20.5, 22.4). */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <>
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-slate">
          {items.map((c, i) => {
            const last = i === items.length - 1;
            return (
              <li key={c.path} className="flex items-center gap-1.5">
                {i > 0 && <ChevronRight className="size-3.5" aria-hidden />}
                {last ? (
                  <span aria-current="page" className="text-ivory">
                    {c.name}
                  </span>
                ) : (
                  <Link href={c.path} className="hover:text-ivory">
                    {c.name}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <JsonLd data={breadcrumbJsonLd(items)} />
    </>
  );
}
