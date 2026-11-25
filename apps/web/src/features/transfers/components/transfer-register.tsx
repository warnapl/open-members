import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { formatMoney } from "@/features/money/format";
import { formatCalendarDate } from "../format";
import type { TransferPage, TransferRow } from "../queries";
import { NEW_TRANSFER_PATH, transfersPageHref } from "../routes";

const linkClass = "font-medium underline underline-offset-4";

/**
 * The Transfer register: the saved notice, the unsettled count, the table and the page
 * navigation (add-transfer spec, section 5). Presentational: the page loads the data.
 * Status, the saved mark and every notice are text, so colour is never the only signal.
 */
export function TransferRegister({ register }: { register: TransferPage }) {
  const addLink = (
    <Link href={NEW_TRANSFER_PATH} className={buttonVariants({ size: "lg" })}>
      Dodaj przelew
    </Link>
  );

  if (register.total === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p>Nie ma jeszcze żadnych przelewów.</p>
        {addLink}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-4">
      {register.savedId ? (
        <p
          role="status"
          className="w-full rounded-2xl border border-success/50 px-3 py-2 text-sm text-success"
        >
          Przelew został zapisany.
        </p>
      ) : null}
      <p className="font-semibold">Nierozliczone: {register.unsettledTotal}</p>
      {addLink}
      <div className="w-full overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">
                Data
              </th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">
                Kwota
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Nadawca
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Tytuł
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {register.rows.map((row) => (
              <TransferRegisterRow key={row.id} row={row} saved={row.id === register.savedId} />
            ))}
          </tbody>
        </table>
      </div>
      <RegisterNavigation register={register} />
    </div>
  );
}

function TransferRegisterRow({ row, saved }: { row: TransferRow; saved: boolean }) {
  return (
    <tr
      className={saved ? "border-t bg-muted" : "border-t"}
      data-saved={saved || undefined}
      aria-current={saved || undefined}
    >
      <td className="px-3 py-2 align-top whitespace-nowrap">
        {saved ? <strong className="mr-2 font-semibold">Nowy</strong> : null}
        {formatCalendarDate(row.transferDate)}
      </td>
      <td className="px-3 py-2 text-right align-top whitespace-nowrap tabular-nums">
        {formatMoney(row.amountMinor, row.currency)}
      </td>
      <td className="px-3 py-2 align-top break-words">{row.sender}</td>
      <td className="px-3 py-2 align-top break-words">{row.title}</td>
      <td
        className={
          row.settled
            ? "px-3 py-2 align-top whitespace-nowrap text-success"
            : "px-3 py-2 align-top whitespace-nowrap text-attention"
        }
      >
        {row.settled ? "Rozliczony" : "Nierozliczony"}
      </td>
    </tr>
  );
}

function RegisterNavigation({ register }: { register: TransferPage }) {
  const { page, pageCount, total } = register;
  return (
    <nav
      aria-label="Strony rejestru"
      className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 text-sm"
    >
      {pageCount > 1 ? (
        <span>
          Strona {page} z {pageCount}
        </span>
      ) : null}
      <span>Przelewów: {total}</span>
      {page > 1 ? (
        <Link href={transfersPageHref(page - 1)} className={linkClass}>
          Poprzednia strona
        </Link>
      ) : null}
      {page < pageCount ? (
        <Link href={transfersPageHref(page + 1)} className={linkClass}>
          Następna strona
        </Link>
      ) : null}
    </nav>
  );
}
