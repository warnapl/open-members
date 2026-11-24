import type { Metadata } from "next";
import { Suspense } from "react";
import { requireMember } from "@/server/guards";

export const metadata: Metadata = { title: "Mój panel · Open Members" };

// Member panel home. A minimal shell for now: the greeting and the member card come
// with #21. The guard runs before anything renders and streams behind the boundary.
export default function MemberHomePage() {
  return (
    <Suspense fallback={null}>
      <MemberHome />
    </Suspense>
  );
}

async function MemberHome() {
  await requireMember();
  return <h1 className="text-3xl font-semibold tracking-tight">Mój panel</h1>;
}
