import { cn } from "@/lib/utils";

export function SkuLabel({ sku, className }: { sku: string; className?: string }) {
  return (
    <p className={cn("font-mono text-xs text-slate", className)}>
      <span className="font-sans">SKU</span> {sku}
    </p>
  );
}
