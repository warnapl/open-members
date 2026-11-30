import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  SettleArrivalNotice,
  SettledTransferView,
  SettleTransferDetails,
} from "@/features/settlement/components/settle-page-parts";
import { SettleTransferForm } from "@/features/settlement/components/settle-transfer-form";
import { getSettleForm } from "@/features/settlement/queries";
import { requireOperator } from "@/server/guards";

export const metadata: Metadata = { title: "Rozlicz przelew · Open Members" };

type Props = PageProps<"/backoffice/transfers/[transferId]/settle">;

// „Rozlicz przelew” (settle-transfer spec, section 5). The guard, the route parameter, the
// search parameters and the database are read inside the boundary (Cache Components).
// Another Organization's Transfer, an unknown id and a malformed one are all not found.
export default function SettleTransferPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <SettleTransfer params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SettleTransfer({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const ctx = await requireOperator();
  const { transferId } = await params;
  // `getSettleForm` answers a malformed id with null, as for an unknown one.
  const form = await getSettleForm(ctx, transferId);
  if (!form) notFound();

  if (form.kind === "settled") {
    return (
      <>
        <h1 className="text-3xl font-semibold tracking-tight">Rozlicz przelew</h1>
        <SettledTransferView
          transfer={form.transfer}
          cursor={form.cursor}
          allocations={form.allocations}
        />
      </>
    );
  }

  // `from` is the literal `new` (P11) or ignored.
  const from = (await searchParams).from === "new" ? "new" : null;
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Rozlicz przelew</h1>
      {from === "new" ? <SettleArrivalNotice /> : null}
      <SettleTransferDetails transfer={form.transfer} />
      <SettleTransferForm
        data={{
          transfer: form.transfer,
          rates: form.rates,
          lastYear: form.lastYear,
          members: form.members,
        }}
        from={from}
      />
    </>
  );
}
