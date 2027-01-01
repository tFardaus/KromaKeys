/** Static-shell placeholder while catalog results stream in. */
export function CatalogSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10" aria-hidden>
      <div className="hidden gap-3 lg:grid lg:content-start">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-5 animate-pulse rounded-sm bg-surface-raised" />
        ))}
      </div>
      <div>
        <div className="h-10 border-b border-line" />
        <div className="mt-6 grid grid-cols-2 border-t border-l border-line xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="border-r border-b border-line p-4">
              <div className="aspect-square animate-pulse rounded-md bg-surface-raised" />
              <div className="mt-3 h-4 w-3/4 animate-pulse rounded-sm bg-surface-raised" />
              <div className="mt-2 h-4 w-1/3 animate-pulse rounded-sm bg-surface-raised" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
