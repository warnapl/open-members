import type { Metadata } from "next";
import { WorkspaceBrand } from "@/features/auth/components/workspace-brand";
import { Suspense } from "react";
import { NoMembershipNotice } from "@/features/auth/components/no-membership-notice";
import { requireNoMembership } from "@/server/guards";

export const metadata: Metadata = { title: "Brak członkostwa · Open Members" };

// Session-only route (engineering standards): it needs a session but no member profile.
// The guard is called in this file, where the static enforcement test looks for it.
export default function NoMembershipPage() {
  return (
    <main className="mx-auto my-auto w-full max-w-md px-4 py-12">
      <div className="grid gap-6 rounded-xl border border-t-4 border-t-primary bg-card p-6 sm:p-8">
        <WorkspaceBrand />
        <Suspense fallback={null}>
          <NoMembership />
        </Suspense>
      </div>
    </main>
  );
}

async function NoMembership() {
  await requireNoMembership();
  return <NoMembershipNotice />;
}
