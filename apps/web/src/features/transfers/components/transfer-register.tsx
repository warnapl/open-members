import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { formatMoney } from "@/features/money/format";
import { formatCalendarDate } from "@/features/dates/format";
import type { TransferPage, TransferRow } from "../queries";
import {
  NEW_TRANSFER_PATH,
  SETTLE_QUEUE_PATH,
  settleHref,
  TRANSFER_IMPORT_PATH,
  transferDeleteHref,
  transferEditHref,
  transfersPageHref,
} from "../routes";

const linkClass = "font-medium underline underline-offset-4";

/** The notice for each row mark (add-transfer Q14, settle-transfer Q5, edit-transfer P5). */
const MARK_NOTICES = {
  saved: "Przelew został zapisany.",
  settled: "Przelew został rozliczony.",
  corrected: "Przelew został zmieniony.",
} as const;

const PLURAL = new Intl.PluralRules("pl-PL");

/** „Zaimportowano 1 przelew.”, „4 przelewy.”, „5 przelewów.” (import-csv spec, Q5). */
export function importedNotice(count: number): string {
  const form = PLURAL.select(count);
  const noun = form === "one" ? "przelew" : form === "few" ? "przelewy" : "przelewów";
  return `Zaimportowano ${count} ${noun}.`;
}

/**
 * The Transfer register: the saved, settled, corrected, deleted or imported notice, the
 * unsettled count, the table and the page navigation (add-transfer spec, section 5;
 * settle-transfer spec, section 5; edit-transfer spec, section 5; import-csv spec, section 6).
 * Presentational: the page loads the data. Status, the marks and every notice are text, so
 * colour is never the only signal.
 */
export function TransferRegister({ register }: { register: TransferPage }) {
  // „Importuj z pliku CSV” sits beside „Dodaj przelew”, also in the empty state (import-csv
  // spec, section 6).
  const addLink = (
    <div className="flex flex-wrap gap-3">
      <Link href={NEW_TRANSFER_PATH} className={buttonVariants({ size: "lg" })}>
        Dodaj przelew
      </Link>
      <Link
        href={TRANSFER_IMPORT_PATH}
        className={buttonVariants({ size: "lg", variant: "outline" })}
      >
        Importuj z pliku CSV
      </Link>
    </div>
  );

  // At most one id is set: the query honours one mark only.
  const markedId = register.savedId ?? register.settledId ?? register.correctedId;
  const markOf = (id: string): RowMark =>
    id === register.savedId
      ? "saved"
      : id === register.settledId
        ? "settled"
        : id === register.correctedId
          ? "corrected"
          : null;
  const noticeMark = markedId ? markOf(markedId) : null;
  const notice = register.deleted
    ? "Przelew został usunięty."
    : register.imported !== null
      ? importedNotice(register.imported)
      : noticeMark
        ? MARK_NOTICES[noticeMark]
        : null;
  const noticeElement = notice ? (
    <p
      role="status"
      className="w-full rounded-2xl border border-success/50 px-3 py-2 text-sm text-success"
    >
      {notice}
    </p>
  ) : null;

  if (register.total === 0) {
    // Deleting the last Transfer lands here, with its notice.
    return (
      <div className="flex flex-col items-start gap-4">
        {noticeElement}
        <p>Nie ma jeszcze żadnych przelewów.</p>
        {addLink}
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col items-start gap-4">
      {noticeElement}
      <div className="flex w-full flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <p className="rounded-lg border bg-card px-4 py-3 font-semibold tabular-nums">
            Nierozliczone: {register.unsettledTotal}
          </p>
          {/* #87: opens the oldest unsettled Transfer; shown only while one waits. A plain link
              to the resolver: see `settleQueueHref`. */}
          {register.unsettledTotal > 0 ? (
            <a
              href={SETTLE_QUEUE_PATH}
              className={buttonVariants({ size: "lg", variant: "secondary" })}
            >
              Rozliczaj po kolei
            </a>
          ) : null}
        </div>
        {addLink}
      </div>
      {/* `relative` keeps the links' visually hidden text inside the scroll box at 360 px. */}
      <div
        role="region"
        aria-label="Tabela przelewów"
        tabIndex={0}
        className="relative w-full overflow-x-auto rounded-xl border bg-card"
      >
        <table aria-label="Rejestr przelewów" className="w-full min-w-[42rem] text-sm">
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
              <th scope="col" className="px-3 py-2 font-semibold">
                Działania
              </th>
            </tr>
          </thead>
          <tbody>
            {register.rows.map((row) => (
              <TransferRegisterRow key={row.id} row={row} mark={markOf(row.id)} />
            ))}
          </tbody>
        </table>
      </div>
      <RegisterNavigation register={register} />
    </div>
  );
}

/** The row the notice is about: just saved (Q14), settled (settle-transfer Q5) or corrected. */
type RowMark = keyof typeof MARK_NOTICES | null;

const MARK_LABELS = {
  saved: "Nowy",
  settled: "Właśnie rozliczony",
  corrected: "Edytowany",
} as const;

function TransferRegisterRow({ row, mark }: { row: TransferRow; mark: RowMark }) {
  const date = formatCalendarDate(row.transferDate);
  const amount = formatMoney(row.amountMinor, row.currency);
  return (
    <tr
      className={mark ? "border-t bg-muted" : "border-t"}
      data-saved={mark === "saved" || undefined}
      data-settled={mark === "settled" || undefined}
      data-corrected={mark === "corrected" || undefined}
      aria-current={mark ? true : undefined}
    >
      <td className="px-3 py-2 align-top whitespace-nowrap">
        {mark ? <strong className="mr-2 font-semibold">{MARK_LABELS[mark]}</strong> : null}
        {date}
      </td>
      <td className="px-3 py-2 text-right align-top whitespace-nowrap tabular-nums">{amount}</td>
      <td className="px-3 py-2 align-top break-words">{row.sender}</td>
      <td className="px-3 py-2 align-top break-words">{row.title}</td>
      <td
        className={
          row.settled
            ? "px-3 py-2 align-top whitespace-nowrap text-success"
            : "px-3 py-2 align-top whitespace-nowrap text-attention"
        }
      >
        {row.settled ? (
          "Rozliczony"
        ) : (
          <>
            Nierozliczony{" "}
            <Link href={settleHref(row.id)} className={`ml-2 text-foreground ${linkClass}`}>
              Rozlicz
              {/* Every row's link reads differently to a screen reader. */}
              <span className="sr-only">
                {" "}
                przelew z {date} na {amount}
              </span>
            </Link>
          </>
        )}
      </td>
      <td className="px-3 py-2 align-top whitespace-nowrap">
        <span className="flex gap-4">
          {row.settled ? null : (
            <Link href={transferEditHref(row.id)} className={linkClass}>
              Edytuj
              <span className="sr-only">
                {" "}
                przelew z {date}, {amount}
              </span>
            </Link>
          )}
          <Link href={transferDeleteHref(row.id)} className={linkClass}>
            Usuń
            <span className="sr-only">
              {" "}
              przelew z {date}, {amount}
            </span>
          </Link>
        </span>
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
