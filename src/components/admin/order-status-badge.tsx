import { ORDER_STATUS_LABEL, type OrderStatusKey } from "@/lib/order-status";
import { cn } from "@/lib/utils";

const styles: Record<OrderStatusKey, string> = {
  PENDING: "border-warning/30 bg-warning/10 text-warning",
  CONFIRMED: "border-violet-text/30 bg-violet/15 text-violet-text",
  PACKED: "border-violet-text/30 bg-violet/15 text-violet-text",
  SHIPPED: "border-violet-text/30 bg-violet/15 text-violet-text",
  DELIVERED: "border-success/30 bg-success/10 text-success",
  CANCELLED: "border-line-strong bg-surface-raised text-slate",
};

export function OrderStatusBadge({ status, className }: { status: OrderStatusKey; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-sm border px-2 text-xs font-medium whitespace-nowrap",
        styles[status],
        className,
      )}
    >
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}
