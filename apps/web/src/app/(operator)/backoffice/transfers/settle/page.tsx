import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  SettledPreviousNotice,
  SettleQueueDone,
} from "@/features/settlement/components/settle-page-parts";
import { resolveSettleQueue } from "@/features/settlement/queries";
import { settleAfterSettledHref, settleHref } from "@/features/transfers/routes";
import { requireOperator } from "@/server/guards";

export const metadata: Metadata = { title: "Rozliczaj po kolei · Open Members" };

type Props = PageProps<"/backoffice/transfers/settle">;

// The settle queue's resolver (#87 spec, Architecture › Web): the only place that decides
// "next", so „Pomiń”, „Zapisz i przejdź do następnego” and „Rozliczaj po kolei” share one
// rule. It opens the next unsettled Transfer after `?after=`, or the oldest, or renders the
// completion state. The guard, the search parameters and the database are read inside the
// boundary (Cache Components).
export default function SettleQueuePage({ searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <SettleQueue searchParams={searchParams} />
    </Suspense>
  );
}

async function SettleQueue({ searchParams }: Pick<Props, "searchParams">) {
  const ctx = await requireOperator();
  const params = await searchParams;
  // A repeated or malformed `after` is ignored: the run starts from the oldest.
  const after = typeof params.after === "string" ? params.after : undefined;
  // `settled` is the literal `1` or ignored; it only carries the fixed notice on.
  const settled = params.settled === "1";

  const step = await resolveSettleQueue(ctx, after);
  if (step.kind === "next") {
    redirect(settled ? settleAfterSettledHref(step.transferId) : settleHref(step.transferId));
  }

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Koniec listy</h1>
      {settled ? <SettledPreviousNotice /> : null}
      <SettleQueueDone unsettled={step.unsettled} />
    </>
  );
}
