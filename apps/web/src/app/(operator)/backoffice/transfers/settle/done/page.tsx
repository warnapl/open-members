import type { Metadata } from "next";
import { Suspense } from "react";
import {
  SettledPreviousNotice,
  SettleQueueDone,
} from "@/features/settlement/components/settle-page-parts";
import { countUnsettledTransfers } from "@/features/transfers/queries";
import { requirePermission } from "@/server/guards";

export const metadata: Metadata = { title: "Koniec listy · Open Members" };

type Props = PageProps<"/backoffice/transfers/settle/done">;

// The settle queue's completion state (#87 spec, UI/UX): no unsettled Transfer comes after
// the one the Operator left. „Wszystkie przelewy są rozliczone.” when none is unsettled,
// otherwise how many wait earlier in order. Its own page, never a redirect, so the save
// action can land here (see `settleQueueHref`). Read inside the boundary (Cache Components).
export default function SettleQueueDonePage({ searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <SettleQueueDoneView searchParams={searchParams} />
    </Suspense>
  );
}

async function SettleQueueDoneView({ searchParams }: Pick<Props, "searchParams">) {
  const ctx = await requirePermission("transfers.settle");
  // `settled` is the literal `1` or ignored; it only shows the fixed notice.
  const settled = (await searchParams).settled === "1";
  const unsettled = await countUnsettledTransfers(ctx);
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Koniec listy</h1>
      {settled ? <SettledPreviousNotice /> : null}
      <SettleQueueDone unsettled={unsettled} />
    </>
  );
}
