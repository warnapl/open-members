import type { Metadata } from "next";
import { Suspense } from "react";
import { NoMembershipNotice } from "@/features/auth/components/no-membership-notice";
import { requireNoMembership } from "@/server/guards";

export const metadata: Metadata = { title: "Brak członkostwa · Open Members" };

// Session-only route (engineering standards): it needs a session but no member profile.
// The guard is called in this file, where the static enforcement test looks for it.
export default function NoMembershipPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-20">
      <Suspense fallback={null}>
        <NoMembership />
      </Suspense>
    </main>
  );
}

async function NoMembership() {
  await requireNoMembership();
  return <NoMembershipNotice />;
}
