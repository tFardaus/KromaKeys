import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { requireAdmin } from "@/lib/auth";
import { tempOwnerId } from "@/lib/ids";
import { site } from "@/lib/site";
import { CategoryForm } from "../category-form";

export const metadata: Metadata = { title: "New category" };

export default async function NewCategoryPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="New category" back={{ href: "/admin/categories", label: "Categories" }} />
      <CategoryForm
        categoryId={null}
        uploadOwnerId={tempOwnerId()}
        host={site.url.replace(/^https?:\/\//, "")}
        initial={{
          name: "",
          slug: "",
          description: "",
          sortOrder: 0,
          isActive: true,
          banner: null,
          metaTitle: "",
          metaDescription: "",
          ogImageUrl: "",
        }}
      />
    </>
  );
}
