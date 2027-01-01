import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { DeliveryZonesForm, StoreSettingsForm } from "./settings-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireAdmin();
  const [settings, zones] = await Promise.all([
    db.storeSettings.findUnique({ where: { id: 1 } }),
    db.deliveryZone.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <>
      <PageHeader
        title="Settings"
        description="Delivery fees, the announcement bar and how customers reach you."
      />
      <div className="grid gap-8">
        <DeliveryZonesForm
          initial={zones.map((z) => ({
            id: z.id,
            uid: z.id,
            name: z.name,
            fee: String(z.fee),
            estimate: z.estimate ?? "",
            isActive: z.isActive,
          }))}
        />
        <StoreSettingsForm
          initial={{
            announcementEnabled: settings?.announcementEnabled ?? false,
            announcementText: settings?.announcementText ?? "",
            contactPhone: settings?.contactPhone ?? "",
            contactEmail: settings?.contactEmail ?? "",
            contactAddress: settings?.contactAddress ?? "",
            facebookUrl: settings?.facebookUrl ?? "",
            instagramUrl: settings?.instagramUrl ?? "",
            youtubeUrl: settings?.youtubeUrl ?? "",
            discordUrl: settings?.discordUrl ?? "",
            lowStockThreshold: String(settings?.lowStockThreshold ?? 5),
          }}
        />
      </div>
    </>
  );
}
