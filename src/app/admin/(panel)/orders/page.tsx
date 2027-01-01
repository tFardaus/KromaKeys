// Placeholder until order management is built with checkout (tasks.md Phase 4, task 24).
import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Orders" />
      <p className="rounded-lg border border-line bg-surface p-6 text-sm text-slate">
        Order management is built together with checkout in the next phase.
      </p>
    </>
  );
}
