import Link from "next/link";
import { formatMoney } from "@/features/money/format";
import { TransferDetails } from "@/features/transfers/components/transfer-details";
import { TRANSFERS_PATH } from "@/features/transfers/routes";
import type { SettledAllocation, SettleTransfer } from "../queries";

// The settle page's read-only parts (settle-transfer spec, section 5). Server Components;
// the page loads the data.

export const ARRIVAL_NOTICE =
  "Przelew został zapisany jako nierozliczony. Rozlicz go teraz albo wróć do niego później.";

/** P11: shown when the Operator arrives from „Zapisz i rozlicz”. */
export function SettleArrivalNotice() {
  return (
    <p
      role="status"
      className="w-full max-w-2xl rounded-2xl border border-success/50 px-3 py-2 text-sm text-success"
    >
      {ARRIVAL_NOTICE}
    </p>
  );
}

/** Q6: what the treasurer matches by, as the edit and delete pages show it too. */
export function SettleTransferDetails({ transfer }: { transfer: SettleTransfer }) {
  return <TransferDetails transfer={transfer} />;
}

/** Q8, P14: a settled Transfer's Allocations, read only, with no way to settle it again. */
export function SettledTransferView({
  transfer,
  allocations,
}: {
  transfer: SettleTransfer;
  allocations: readonly SettledAllocation[];
}) {
  return (
    <div className="flex w-full flex-col items-start gap-4">
      <p
        role="status"
        className="w-full max-w-2xl rounded-2xl border border-success/50 px-3 py-2 text-sm text-success"
      >
        Ten przelew jest już rozliczony.
      </p>
      <SettleTransferDetails transfer={transfer} />
      <div className="w-full max-w-2xl overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-[24rem] text-sm">
          <caption className="sr-only">Przypisania przelewu</caption>
          <thead className="bg-muted text-left">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">
                Członek
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Rok
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Kwota
              </th>
            </tr>
          </thead>
          <tbody>
            {allocations.map((allocation) => (
              <tr key={`${allocation.memberLabel}-${allocation.duesYear}`} className="border-t">
                <td className="px-3 py-2">{allocation.memberLabel}</td>
                <td className="px-3 py-2 tabular-nums">{allocation.duesYear}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                  {formatMoney(allocation.amountMinor, transfer.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        <Link href={TRANSFERS_PATH} className="font-medium underline underline-offset-4">
          Wróć do rejestru
        </Link>
      </p>
    </div>
  );
}
