import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MemberCard } from "@/features/member-card/components/member-card";
import { getOwnCard } from "@/features/member-card/queries";
import { requireMember } from "@/server/guards";

export const metadata: Metadata = { title: "Mój panel · Open Members" };

// Member panel home: the signed-in Member's own card (member card spec, PR 2). The page reads
// no params or searchParams, so nothing in the request can name another Member. The heading
// and the fallback hold no personal data; only the streamed section after the guard does.
export default function MemberHomePage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Mój panel</h1>
      <Suspense fallback={<p className="text-muted-foreground">Wczytywanie…</p>}>
        <MemberCardSection />
      </Suspense>
    </>
  );
}

async function MemberCardSection() {
  const ctx = await requireMember();
  const card = await getOwnCard(ctx);
  if (!card) notFound();
  return <MemberCard card={card} />;
}
