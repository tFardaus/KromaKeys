"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Storefront error boundary with a retry (design.md "Error Handling"). No PII is logged. */
export default function StoreError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("storefront error", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="mx-auto max-w-[90rem] px-4 py-20 sm:px-6 lg:px-12">
      <h1 className="text-3xl tracking-[-0.03em] sm:text-4xl">
        Something went wrong loading this page
      </h1>
      <p className="mt-3 max-w-[52ch] text-slate">
        It’s on our side, not yours. Try again, and if it keeps happening, come back in a few
        minutes.
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-xs text-slate">Reference {error.digest}</p>
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="keycap inline-flex h-12 items-center rounded-lg bg-violet px-6 text-sm font-medium text-on-violet hover:bg-violet-hover"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex h-12 items-center rounded-lg border border-line px-6 text-sm text-ivory"
        >
          Go to the homepage
        </Link>
      </div>
    </div>
  );
}
