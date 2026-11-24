import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { redirectIfSignedIn } from "@/server/guards";

export const metadata: Metadata = { title: "Logowanie · Open Members" };

// Public route. The form is part of the static shell; only the check for an existing
// session reads the request, so it streams behind its own boundary (Cache Components).
export default function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-6 py-20">
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">Open Members</p>
        <h1 className="text-3xl font-semibold tracking-tight">Zaloguj się</h1>
      </header>
      <SignInForm />
    </main>
  );
}

async function RedirectIfSignedIn() {
  await redirectIfSignedIn();
  return null;
}
