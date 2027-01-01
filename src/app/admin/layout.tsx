import type { Metadata } from "next";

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
  return children;
}
