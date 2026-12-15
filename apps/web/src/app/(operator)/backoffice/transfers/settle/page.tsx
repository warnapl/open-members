import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { resolveSettleQueue } from "@/features/settlement/queries";
import {
  settleAfterSettledHref,
  settleHref,
  settleQueueDoneHref,
} from "@/features/transfers/routes";
import { requirePermission } from "@/server/guards";

export const metadata: Metadata = { title: "Rozliczaj po kolei · Open Members" };

type Props = PageProps<"/backoffice/transfers/settle">;

// The settle queue's resolver (#87 spec, Architecture › Web). Its query, `resolveSettleQueue`,
// is the only place that decides "next", so „Pomiń”, „Zapisz i przejdź do następnego” and
// „Rozliczaj po kolei” share one rule. It opens the next unsettled Transfer after `?after=`,
// or the oldest, or else the completion state at `/backoffice/transfers/settle/done`. It
// renders nothing of its own and is reached by full loads only (`settleQueueHref`). The
// guard, the search parameters and the database are read inside the boundary.
export default function SettleQueuePage({ searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <SettleQueue searchParams={searchParams} />
    </Suspense>
  );
}

async function SettleQueue({ searchParams }: Pick<Props, "searchParams">): Promise<never> {
  const ctx = await requirePermission("transfers.settle");
  const params = await searchParams;
  // A repeated or malformed `after` is ignored: the run starts from the oldest.
  const after = typeof params.after === "string" ? params.after : undefined;
  // `settled` is the literal `1` or ignored; it only carries the fixed notice on.
  const settled = params.settled === "1";

  const step = await resolveSettleQueue(ctx, after);
  if (step.kind === "next") {
    redirect(settled ? settleAfterSettledHref(step.transferId) : settleHref(step.transferId));
  }
  redirect(settleQueueDoneHref(settled));
}
