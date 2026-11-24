import type { Metadata } from "next";
import { Suspense } from "react";
import { NoMembershipNotice } from "@/features/auth/components/no-membership-notice";

export const metadata: Metadata = { title: "Brak członkostwa · Open Members" };

// Session-only route (engineering standards): it needs a session but no member profile.
export default function NoMembershipPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-20">
      <Suspense fallback={null}>
        <NoMembershipNotice />
      </Suspense>
    </main>
  );
}
