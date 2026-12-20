import type { Metadata } from "next";
import { Suspense } from "react";
import { TransferImport } from "@/features/transfers/components/transfer-import";
import { requirePermission } from "@/server/guards";

export const metadata: Metadata = { title: "Importuj przelewy z pliku CSV · Open Members" };

// The bank CSV import (import-csv spec, section 6). The guard runs inside the boundary
// (Cache Components); nothing renders before it. The file and the preview never reach a
// URL: the client component keeps them in memory.
export default function TransferImportPage() {
  return (
    <Suspense fallback={null}>
      <ImportPage />
    </Suspense>
  );
}

async function ImportPage() {
  await requirePermission("transfers.import");
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Importuj przelewy z pliku CSV</h1>
      <TransferImport />
    </>
  );
}
