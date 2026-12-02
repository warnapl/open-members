import type { Metadata } from "next";
import { WorkspaceBrand } from "@/features/auth/components/workspace-brand";
import { Suspense } from "react";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { redirectIfSignedIn } from "@/server/guards";

export const metadata: Metadata = { title: "Logowanie · Open Members" };

// Public route. The form is part of the static shell; only the check for an existing
// session reads the request, so it streams behind its own boundary (Cache Components).
export default function SignInPage() {
  return (
    <main className="mx-auto my-auto w-full max-w-md px-4 py-12">
      <div className="grid gap-6 rounded-xl border border-t-4 border-t-primary bg-card p-6 sm:p-8">
        <WorkspaceBrand />
        <Suspense fallback={null}>
          <RedirectIfSignedIn />
        </Suspense>
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">Zaloguj się</h1>
        </header>
        <SignInForm />
      </div>
    </main>
  );
}

async function RedirectIfSignedIn() {
  await redirectIfSignedIn();
  return null;
}
