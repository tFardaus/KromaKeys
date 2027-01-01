import { getSettings } from "@/server/catalog/queries";

/** Optional store-wide notice above the header (Requirement 2.2). */
export async function AnnouncementBar() {
  const { announcement } = await getSettings();
  if (!announcement) return null;
  return <p className="bg-violet px-4 py-2 text-center text-sm text-on-violet">{announcement}</p>;
}
