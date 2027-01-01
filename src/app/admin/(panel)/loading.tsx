export default function AdminLoading() {
  return (
    <div className="grid gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="h-8 w-48 animate-pulse rounded-md bg-surface-raised" />
      <div className="h-64 animate-pulse rounded-lg border border-line bg-surface" />
    </div>
  );
}
