import Link from "next/link";
import { Suspense } from "react";
import { AdminMobileNav, AdminSidebarNav } from "@/components/admin/admin-nav";
import { AdminUser, AdminUserFallback } from "@/components/admin/admin-user";

export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  const user = (
    <Suspense fallback={<AdminUserFallback />}>
      <AdminUser />
    </Suspense>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
        <Link href="/admin" className="px-5 py-5 font-heading text-base font-bold tracking-tight">
          KromaKeys <span className="font-sans text-sm font-normal text-slate">Admin</span>
        </Link>
        <div className="flex-1 overflow-y-auto px-3">
          <AdminSidebarNav />
        </div>
        <div className="border-t border-line p-3">{user}</div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-bg/90 px-3 backdrop-blur lg:hidden">
          <AdminMobileNav footer={user} />
          <Link href="/admin" className="font-heading font-bold tracking-tight">
            KromaKeys <span className="font-sans text-sm font-normal text-slate">Admin</span>
          </Link>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
