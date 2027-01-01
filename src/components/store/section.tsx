import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Page-width container used by every storefront section. */
export function Container({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-12", className)}>
      {children}
    </div>
  );
}

/** Section heading row: title on the left, optional link on the right, one rule below. */
export function SectionHeading({
  id,
  title,
  count,
  link,
}: {
  id: string;
  title: string;
  count?: string;
  link?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-5">
      <h2 id={id} className="text-2xl tracking-[-0.025em] sm:text-3xl">
        {title}
        {count && (
          <span className="ml-3 align-middle font-mono text-sm font-normal text-slate">
            {count}
          </span>
        )}
      </h2>
      {link && (
        <Link
          href={link.href}
          className="inline-flex items-center gap-1.5 text-sm text-violet-text hover:underline"
        >
          {link.label}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}
