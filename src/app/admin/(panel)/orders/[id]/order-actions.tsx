"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { addOrderNoteAction, advanceOrderAction, cancelOrderAction } from "@/actions/admin/orders";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ORDER_STATUS_LABEL, type OrderStatusKey } from "@/lib/order-status";

/** Next-step button and Cancel with confirmation (Requirement 18.4–18.9). */
export function StatusActions({
  orderId,
  status,
  next,
  cancellable,
}: {
  orderId: string;
  status: OrderStatusKey;
  next: OrderStatusKey | null;
  cancellable: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");

  if (!next && !cancellable) {
    return (
      <p className="text-sm text-slate">
        This order is {ORDER_STATUS_LABEL[status].toLowerCase()}. No further changes.
      </p>
    );
  }

  return (
    <div className="grid gap-3">
      <label htmlFor="status-note" className="text-sm text-slate">
        Note for the timeline (optional)
      </label>
      <Textarea
        id="status-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        rows={2}
      />
      <div className="flex flex-wrap gap-2">
        {next && (
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await advanceOrderAction({
                  orderId,
                  from: status,
                  to: next,
                  note: note || undefined,
                });
                if (res.ok) {
                  toast.success(res.message);
                  setNote("");
                } else toast.error(res.message);
                router.refresh();
              })
            }
          >
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            Mark as {ORDER_STATUS_LABEL[next].toLowerCase()}
          </Button>
        )}
        {cancellable && (
          <ConfirmButton
            trigger={
              <Button variant="outline" disabled={pending} className="text-danger">
                Cancel order
              </Button>
            }
            title="Cancel this order?"
            description="The order is marked cancelled and every item goes back into stock. This can't be undone."
            confirmLabel="Cancel order"
            onConfirm={async () => {
              const res = await cancelOrderAction({ orderId, note: note || undefined });
              if (res.ok) {
                toast.success(res.message);
                setNote("");
              } else toast.error(res.message);
              router.refresh();
            }}
          />
        )}
      </div>
    </div>
  );
}

/** Internal notes form; notes are never shown to customers (Requirement 18.10). */
export function AddNoteForm({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await addOrderNoteAction({ orderId, body });
          if (res.ok) {
            setBody("");
            setError(null);
            router.refresh();
          } else setError(res.message);
        });
      }}
    >
      <label htmlFor="order-note" className="sr-only">
        Add an internal note
      </label>
      <Textarea
        id="order-note"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={1000}
        rows={3}
        placeholder="Only admins see these notes."
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "order-note-error" : undefined}
      />
      {error && (
        <p id="order-note-error" className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <div>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden />}
          Add note
        </Button>
      </div>
    </form>
  );
}
