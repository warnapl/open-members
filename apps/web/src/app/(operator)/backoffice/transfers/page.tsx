import type { Metadata } from "next";
import { Suspense } from "react";
import { TransferRegister } from "@/features/transfers/components/transfer-register";
import { parseTransfersPageParams } from "@/features/transfers/page-params";
import { listTransfers } from "@/features/transfers/queries";
import { requirePermission } from "@/server/guards";

export const metadata: Metadata = { title: "Przelewy · Open Members" };

// „Przelewy”: the Organization's Transfer register, 50 per page, newest first. Every
// request-time read (the guard, the search params, the database) happens inside the
// boundary, because Cache Components is on. Nothing renders before the guard.
export default function TransfersPage({ searchParams }: PageProps<"/backoffice/transfers">) {
  return (
    <Suspense fallback={null}>
      <Register searchParams={searchParams} />
    </Suspense>
  );
}

async function Register({
  searchParams,
}: Pick<PageProps<"/backoffice/transfers">, "searchParams">) {
  const ctx = await requirePermission("transfers.view");
  const register = await listTransfers(ctx, parseTransfersPageParams(await searchParams));
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Przelewy</h1>
      <TransferRegister register={register} />
    </>
  );
}
