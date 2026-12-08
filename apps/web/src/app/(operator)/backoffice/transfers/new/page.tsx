import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { currencySymbol } from "@/features/money/format";
import { AddTransferForm } from "@/features/transfers/components/add-transfer-form";
import { todayInWarsaw } from "@/features/transfers/dates";
import { organizationCurrency } from "@/features/transfers/queries";
import { TRANSFERS_PATH } from "@/features/transfers/routes";
import { requirePermission } from "@/server/guards";

export const metadata: Metadata = { title: "Dodaj przelew · Open Members" };

// „Dodaj przelew”: one Transfer typed in by hand. The guard, the clock and the
// Organization's currency are read inside the boundary (Cache Components).
export default function NewTransferPage() {
  return (
    <Suspense fallback={null}>
      <NewTransfer />
    </Suspense>
  );
}

async function NewTransfer() {
  const ctx = await requirePermission("transfers.create");
  const currency = await organizationCurrency(ctx);
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Dodaj przelew</h1>
      <AddTransferForm maxDate={todayInWarsaw()} currencySymbol={currencySymbol(currency)} />
      <p>
        <Link href={TRANSFERS_PATH} className="font-medium underline underline-offset-4">
          Wróć do rejestru
        </Link>
      </p>
    </>
  );
}
