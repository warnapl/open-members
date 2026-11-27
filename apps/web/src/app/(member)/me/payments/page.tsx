import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PaymentHistory } from "@/features/member-payments/components/payment-history";
import { getOwnPayments } from "@/features/member-payments/queries";
import { requireMember } from "@/server/guards";

export const metadata: Metadata = { title: "Historia wpłat · Open Members" };

// „Historia wpłat”: the Transfers settled for the signed-in Member, with only their own part
// of each (transfer history spec). The page reads no params or searchParams, so nothing in the
// request can name another Member. The heading and the fallback hold no personal data; only
// the streamed section after the guard does.
export default function MemberPaymentsPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Historia wpłat</h1>
      <Suspense fallback={<p className="text-muted-foreground">Wczytywanie…</p>}>
        <PaymentHistorySection />
      </Suspense>
    </>
  );
}

async function PaymentHistorySection() {
  const ctx = await requireMember();
  const payments = await getOwnPayments(ctx);
  if (!payments) notFound();
  return <PaymentHistory payments={payments} />;
}
