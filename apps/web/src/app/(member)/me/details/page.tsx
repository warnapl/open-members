import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MemberDetailsList } from "@/features/member-details/components/member-details-list";
import { getOwnDetails } from "@/features/member-details/queries";
import { requireMember } from "@/server/guards";

export const metadata: Metadata = { title: "Moje dane · Open Members" };

// „Moje dane”: the signed-in Member's own email, first and last name, read only. The page
// reads no params or searchParams, so nothing in the request can name another Member. The
// heading and the fallback hold no personal data; only the streamed section after the
// guard does.
export default function MemberDetailsPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Moje dane</h1>
      <Suspense fallback={<p className="text-muted-foreground">Wczytywanie…</p>}>
        <MemberDetailsSection />
      </Suspense>
    </>
  );
}

async function MemberDetailsSection() {
  const ctx = await requireMember();
  const details = await getOwnDetails(ctx);
  if (!details) notFound();
  return <MemberDetailsList details={details} />;
}
