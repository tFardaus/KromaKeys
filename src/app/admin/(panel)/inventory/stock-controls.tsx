"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { History, Loader2, PencilLine } from "lucide-react";
import { toast } from "sonner";
import { adjustStockAction, getStockMovements, type MovementRow } from "@/actions/admin/inventory";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type Mode = "add" | "remove" | "set";
const MODES: { value: Mode; label: string }[] = [
  { value: "add", label: "Add" },
  { value: "remove", label: "Remove" },
  { value: "set", label: "Set to" },
];

/** Inline stock editor (Requirement 17.2). */
export function StockAdjuster({
  variantId,
  label,
  stock,
}: {
  variantId: string;
  label: string;
  stock: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("add");
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const n = Number(value || 0);
  const preview = mode === "set" ? n : mode === "add" ? stock + n : stock - n;

  function apply(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await adjustStockAction({ variantId, mode, value, note });
      if (!res.ok) {
        setError(res.fieldErrors?.value ?? res.message);
        return;
      }
      toast.success(`${label}: ${res.message}`);
      setOpen(false);
      setValue("");
      setNote("");
      router.refresh();
    });
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Adjust stock for ${label}`}>
          <PencilLine aria-hidden />
          Adjust
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <form onSubmit={apply} className="grid gap-3" noValidate>
          <p className="text-sm font-medium">
            Adjust stock <span className="font-mono text-slate">(now {stock})</span>
          </p>
          <div
            role="radiogroup"
            aria-label="Adjustment type"
            className="grid grid-cols-3 gap-1 rounded-md border border-line p-1"
          >
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={mode === m.value}
                onClick={() => setMode(m.value)}
                className={cn(
                  "h-7 rounded-sm text-sm",
                  mode === m.value ? "bg-violet text-on-violet" : "text-slate hover:text-ivory",
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
          <label className="grid gap-1 text-sm">
            <span>Units</span>
            <Input
              autoFocus
              value={value}
              inputMode="numeric"
              className="font-mono"
              aria-invalid={error ? true : undefined}
              onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ""))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span>
              Reason <span className="text-slate">(optional)</span>
            </span>
            <Input
              value={note}
              maxLength={200}
              placeholder="Restock from supplier"
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <p className={cn("text-sm", preview < 0 ? "text-danger" : "text-slate")}>
            New stock: <span className="font-mono">{value ? preview : "—"}</span>
          </p>
          {error && (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" disabled={pending || !value || preview < 0}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            Update stock
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

const REASON_LABEL: Record<MovementRow["reason"], string> = {
  INITIAL: "Initial stock",
  ORDER_PLACED: "Order placed",
  ORDER_CANCELLED: "Order cancelled",
  MANUAL_ADJUSTMENT: "Manual adjustment",
};

const when = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

/** Stock Movement history for one variant (Requirement 17.6). */
export function MovementHistory({
  variantId,
  label,
  sku,
}: {
  variantId: string;
  label: string;
  sku: string;
}) {
  const [rows, setRows] = useState<MovementRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    const res = await getStockMovements(variantId);
    if (res.ok) setRows(res.data);
    else setError(res.message);
  }

  return (
    <Sheet onOpenChange={(o) => o && void load()}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={`Stock history for ${label}`}>
          <History aria-hidden />
          History
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Stock history</SheetTitle>
          <SheetDescription>
            {label} · <span className="font-mono">{sku}</span>
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          {error && <p className="text-sm text-danger">{error}</p>}
          {!rows && !error && (
            <p className="flex items-center gap-2 text-sm text-slate">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
            </p>
          )}
          {rows && rows.length === 0 && (
            <p className="text-sm text-slate">No stock changes recorded yet.</p>
          )}
          {rows && rows.length > 0 && (
            <ol className="grid gap-2">
              {rows.map((r) => (
                <li key={r.id} className="rounded-md border border-line p-3 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-ivory">{REASON_LABEL[r.reason]}</span>
                    <span
                      className={cn(
                        "font-mono",
                        r.delta > 0 ? "text-success" : r.delta < 0 ? "text-danger" : "text-slate",
                      )}
                    >
                      {r.delta > 0 ? `+${r.delta}` : r.delta} → {r.stockAfter}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate">
                    {when.format(new Date(r.createdAt))}
                    {r.adminName && ` · ${r.adminName}`}
                    {r.orderId && r.orderNumber && (
                      <>
                        {" · "}
                        <Link
                          href={`/admin/orders/${r.orderId}`}
                          className="font-mono text-violet-text hover:underline"
                        >
                          {r.orderNumber}
                        </Link>
                      </>
                    )}
                  </p>
                  {r.note && <p className="mt-1 text-xs text-slate">{r.note}</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
