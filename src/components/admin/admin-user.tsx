import { LogOut } from "lucide-react";
import { logoutAction } from "@/actions/admin/auth";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";

/** Reads the session, so it renders inside a Suspense boundary. */
export async function AdminUser() {
  const admin = await requireAdmin();
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-ivory">{admin.name}</p>
        <p className="truncate text-xs text-slate">{admin.email}</p>
      </div>
      <form action={logoutAction}>
        <Button type="submit" variant="ghost" size="icon" aria-label="Sign out" title="Sign out">
          <LogOut />
        </Button>
      </form>
    </div>
  );
}

export function AdminUserFallback() {
  return <div className="h-9 animate-pulse rounded-md bg-surface-raised" aria-hidden />;
}
