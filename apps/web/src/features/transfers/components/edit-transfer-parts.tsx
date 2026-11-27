import Link from "next/link";
import type { TransferForEdit } from "../queries";
import { transferDeleteHref, TRANSFERS_PATH } from "../routes";
import { TransferDetails } from "./transfer-details";

// The edit page's read-only parts (edit-transfer spec, section 5). Server Components; the
// page loads the data.

const linkClass = "font-medium underline underline-offset-4";

export const SETTLED_NOT_CORRECTABLE =
  "Rozliczonego przelewu nie można poprawić. Możesz go usunąć, a potem wprowadzić i rozliczyć ponownie.";

/** The links under the correction form, and under the settled view. */
export function EditTransferLinks({ transferId }: { transferId: string }) {
  return (
    <p className="flex flex-wrap gap-x-6 gap-y-2">
      <Link href={transferDeleteHref(transferId)} className={linkClass}>
        Usuń przelew
      </Link>
      <Link href={TRANSFERS_PATH} className={linkClass}>
        Wróć do rejestru
      </Link>
    </p>
  );
}

/** A settled Transfer's edit URL: its details and why it cannot be corrected. No form (D03). */
export function SettledTransferEditView({ transfer }: { transfer: TransferForEdit }) {
  return (
    <div className="flex w-full flex-col items-start gap-4">
      <TransferDetails transfer={transfer} />
      <p role="status" className="w-full max-w-2xl rounded-2xl border px-3 py-2 text-sm">
        {SETTLED_NOT_CORRECTABLE}
      </p>
      <EditTransferLinks transferId={transfer.id} />
    </div>
  );
}
