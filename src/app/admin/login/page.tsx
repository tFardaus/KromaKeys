import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  const next = searchParams.then((sp) => (typeof sp.next === "string" ? sp.next : undefined));
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="mb-8 font-heading text-lg font-bold tracking-tight text-ivory">KromaKeys</p>
        <div className="rounded-xl border border-line bg-surface p-6 sm:p-8">
          <h1 className="text-2xl">Sign in to the admin panel</h1>
          <p className="mt-1.5 text-sm text-slate">Store staff only.</p>
          <Suspense>
            <LoginForm nextPromise={next} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
