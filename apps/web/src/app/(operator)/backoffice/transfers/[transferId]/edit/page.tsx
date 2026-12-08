import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { currencySymbol } from "@/features/money/format";
import { CorrectTransferForm } from "@/features/transfers/components/correct-transfer-form";
import {
  EditTransferLinks,
  SettledTransferEditView,
} from "@/features/transfers/components/edit-transfer-parts";
import { todayInWarsaw } from "@/features/transfers/dates";
import { getTransferForEdit } from "@/features/transfers/queries";
import { requirePermission } from "@/server/guards";

export const metadata: Metadata = { title: "Edytuj przelew · Open Members" };

type Props = PageProps<"/backoffice/transfers/[transferId]/edit">;

// „Edytuj przelew” (edit-transfer spec, section 5). The guard, the route parameter, the clock
// and the database are read inside the boundary (Cache Components). Another Organization's
// Transfer, an unknown id and a malformed one are all not found.
export default function EditTransferPage({ params }: Props) {
  return (
    <Suspense fallback={null}>
      <EditTransfer params={params} />
    </Suspense>
  );
}

async function EditTransfer({ params }: Pick<Props, "params">) {
  const ctx = await requirePermission("transfers.edit");
  const { transferId } = await params;
  // `getTransferForEdit` answers a malformed id with null, as for an unknown one.
  const transfer = await getTransferForEdit(ctx, transferId);
  if (!transfer) notFound();

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Edytuj przelew</h1>
      {transfer.settled ? (
        <SettledTransferEditView transfer={transfer} />
      ) : (
        <CorrectTransferForm
          transfer={transfer}
          maxDate={todayInWarsaw()}
          currencySymbol={currencySymbol(transfer.currency)}
          links={<EditTransferLinks transferId={transfer.id} />}
        />
      )}
    </>
  );
}
