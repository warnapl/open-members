import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeleteTransferForm } from "@/features/transfers/components/delete-transfer-form";
import {
  SettledDeletionPreview,
  UnsettledDeletionNote,
} from "@/features/transfers/components/delete-transfer-parts";
import { TransferDetails } from "@/features/transfers/components/transfer-details";
import { getTransferDeletion } from "@/features/transfers/queries";
import { requireOperator } from "@/server/guards";

export const metadata: Metadata = { title: "Usuń przelew · Open Members" };

type Props = PageProps<"/operator/transfers/[transferId]/delete">;

// „Usuń przelew” (edit-transfer spec, section 5, Q2–Q4). The guard, the route parameter and
// the database are read inside the boundary (Cache Components). Another Organization's
// Transfer, an unknown id and a malformed one are all not found. Nothing is deleted until
// the Operator confirms.
export default function DeleteTransferPage({ params }: Props) {
  return (
    <Suspense fallback={null}>
      <DeleteTransfer params={params} />
    </Suspense>
  );
}

async function DeleteTransfer({ params }: Pick<Props, "params">) {
  const ctx = await requireOperator();
  const { transferId } = await params;
  // `getTransferDeletion` answers a malformed id with null, as for an unknown one.
  const deletion = await getTransferDeletion(ctx, transferId);
  if (!deletion) notFound();
  const { transfer } = deletion;

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Usuń przelew</h1>
      <TransferDetails transfer={transfer} />
      {transfer.settled ? (
        <SettledDeletionPreview deletion={deletion} />
      ) : (
        <UnsettledDeletionNote />
      )}
      <DeleteTransferForm
        transferId={transfer.id}
        version={transfer.version}
        settled={transfer.settled}
      />
    </>
  );
}
