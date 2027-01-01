import type { Metadata } from "next";
import { Toaster } from "@/components/ui/sonner";

// Every Admin Panel page is kept out of search engines (Requirement 13.5).
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · KromaKeys Admin" },
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  // Toasts are only used by admin screens, so the storefront doesn't ship the library.
  return (
    <>
      {children}
      <Toaster position="bottom-right" />
    </>
  );
}
