import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SettleHeading } from "@/features/settlement/components/settle-heading";
import {
  SettleArrivalNotice,
  SettledPreviousNotice,
  SettledTransferView,
  SettleQueuePane,
  SettleQueueProgress,
  SettleTransferDetails,
} from "@/features/settlement/components/settle-page-parts";
import { SettleTransferForm } from "@/features/settlement/components/settle-transfer-form";
import { getSettleForm } from "@/features/settlement/queries";
import { requirePermission } from "@/server/guards";

export const metadata: Metadata = { title: "Rozlicz przelew · Open Members" };

type Props = PageProps<"/backoffice/transfers/[transferId]/settle">;

// „Rozlicz przelew” (settle-transfer spec, section 5; #87 spec, UI/UX). The guard, the route
// parameter, the search parameters and the database are read inside the boundary (Cache
// Components). Another Organization's Transfer, an unknown id and a malformed one are all
// not found.
export default function SettleTransferPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <SettleTransfer params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SettleTransfer({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const ctx = await requirePermission("transfers.settle");
  const { transferId } = await params;
  // `getSettleForm` answers a malformed id with null, as for an unknown one.
  const form = await getSettleForm(ctx, transferId);
  if (!form) notFound();

  if (form.kind === "settled") {
    return (
      <>
        <SettleHeading>Rozlicz przelew</SettleHeading>
        <SettledTransferView
          transfer={form.transfer}
          cursor={form.cursor}
          allocations={form.allocations}
        />
      </>
    );
  }

  const query = await searchParams;
  // `from` is the literal `new` (P11) or ignored; `settled` is the literal `1` or ignored. The
  // settled notice is fixed text and reads no id (#87 spec, API Contracts).
  const from = query.from === "new" ? "new" : null;
  const settled = query.settled === "1";
  return (
    <>
      <SettleHeading>Rozlicz przelew</SettleHeading>
      {settled ? <SettledPreviousNotice /> : null}
      {from === "new" ? <SettleArrivalNotice /> : null}
      <SettleQueueProgress queue={form.queue} />
      {/* Q6: two panes from `lg`, the queue narrowing to 224 px below `xl`; one column below. */}
      <div className="grid w-full gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)]">
        <SettleQueuePane transfer={form.transfer} queue={form.queue} />
        <div className="flex min-w-0 flex-col gap-6">
          <SettleTransferDetails transfer={form.transfer} />
          <SettleTransferForm
            data={{
              transfer: form.transfer,
              rates: form.rates,
              lastYear: form.lastYear,
              members: form.members,
            }}
            suggestion={form.suggestion}
            from={from}
            cursor={form.cursor}
          />
        </div>
      </div>
    </>
  );
}
