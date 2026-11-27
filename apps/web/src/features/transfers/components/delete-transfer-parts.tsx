import type { CalendarDate, CurrencyCode } from "@open-members/core";
import { formatMoney } from "@/features/money/format";
import { formatCalendarDate } from "@/features/dates/format";
import type { AffectedMember, ReopenedYear, TransferDeletion } from "../queries";
import { DeleteTransferForm } from "./delete-transfer-form";
import { TransferDetails } from "./transfer-details";

// The deletion page's read-only parts (edit-transfer spec, section 5, Q2 and Q3). Server
// Components; the page loads the data. Every change is text, so colour is never the only
// signal.

export const UNSETTLED_DELETION_NOTE =
  "Usunięty przelew zniknie z rejestru. Aplikacja nie zachowa po nim śladu.";
export const SETTLED_DELETION_INTRO =
  "Ten przelew jest rozliczony. Razem z nim zostaną usunięte jego przypisania:";
export const PREVIEW_HEADING = "Przewidywana zmiana składek:";
export const PREVIEW_CAVEAT =
  "Te kwoty i daty wyliczono przy otwarciu strony. Rozliczenie lub usunięcie innego przelewu może je zmienić.";
export const SETTLED_DELETION_NOTE =
  "Aplikacja nie zachowa śladu po usuniętym przelewie. Aby poprawić rozliczenie, wprowadź przelew ponownie i rozlicz go.";

function paidThroughText(date: CalendarDate | null): string {
  return date ? formatCalendarDate(date) : "brak";
}

/** „Nowak Ewa (#0001): składka opłacona do 31.12.2026 → brak”, or „… (bez zmian)”. */
export function paidThroughLine(member: AffectedMember): string {
  const now = paidThroughText(member.paidThroughNow);
  const change =
    member.paidThroughNow === member.paidThroughAfter
      ? `${now} (bez zmian)`
      : `${now} → ${paidThroughText(member.paidThroughAfter)}`;
  return `${member.label}: składka opłacona do ${change}`;
}

/**
 * The line for one of this Transfer's years whose amount due increases, or null when it does
 * not change (E11): „Rok 2026 będzie znowu należny: 120,00 zł.” when it owed nothing before,
 * „Rok 2026: należne wzrośnie z 30,00 zł do 60,00 zł.” when it already owed something.
 */
export function reopenedYearLine(year: ReopenedYear, currency: CurrencyCode): string | null {
  if (year.dueAfterMinor <= year.dueBeforeMinor) return null;
  const after = formatMoney(year.dueAfterMinor, currency);
  if (year.dueBeforeMinor === 0) return `Rok ${year.year} będzie znowu należny: ${after}.`;
  const before = formatMoney(year.dueBeforeMinor, currency);
  return `Rok ${year.year}: należne wzrośnie z ${before} do ${after}.`;
}

/** Q3: what deleting an unsettled Transfer means. */
export function UnsettledDeletionNote() {
  return <p className="w-full max-w-2xl">{UNSETTLED_DELETION_NOTE}</p>;
}

/** Q2: the Allocations that go, and each affected Member's dues before and after. */
export function SettledDeletionPreview({ deletion }: { deletion: TransferDeletion }) {
  const { currency } = deletion.transfer;
  return (
    <div className="flex w-full max-w-2xl flex-col items-start gap-4">
      <p>{SETTLED_DELETION_INTRO}</p>
      <div className="w-full overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-[20rem] text-sm">
          <caption className="sr-only">Przypisania, które zostaną usunięte</caption>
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
            {deletion.allocations.map((allocation) => (
              <tr key={`${allocation.memberLabel}-${allocation.duesYear}`} className="border-t">
                <td className="px-3 py-2">{allocation.memberLabel}</td>
                <td className="px-3 py-2 tabular-nums">{allocation.duesYear}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                  {formatMoney(allocation.amountMinor, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="text-lg font-semibold">{PREVIEW_HEADING}</h2>
      <p className="text-sm text-muted-foreground">{PREVIEW_CAVEAT}</p>
      <ul className="flex list-disc flex-col gap-2 pl-5">
        {deletion.members.map((member) => {
          const years = member.years
            .map((year) => reopenedYearLine(year, currency))
            .filter((line): line is string => line !== null);
          return (
            <li key={member.label}>
              {paidThroughLine(member)}
              {years.length > 0 ? (
                <ul className="mt-1 flex flex-col gap-1">
                  {years.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p>{SETTLED_DELETION_NOTE}</p>
    </div>
  );
}

/**
 * The deletion page under its heading: the Transfer's details, the settled preview (Q2) or the
 * unsettled note (Q3), and the confirm form posting the version the page shows.
 */
export function DeleteTransferView({ deletion }: { deletion: TransferDeletion }) {
  const { transfer } = deletion;
  return (
    <>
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
