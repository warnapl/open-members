import type { CalendarDate, CurrencyCode, Money } from "@open-members/core";
import { formatMoney } from "@/features/money/format";
import { formatCalendarDate } from "@/features/dates/format";

/** What the details list shows of a Transfer. */
export interface TransferDetailsData {
  transferDate: CalendarDate;
  amountMinor: Money;
  currency: CurrencyCode;
  sender: string;
  title: string;
}

/**
 * A Transfer's date, amount, Sender and title as a definition list, as the settle, edit and
 * delete pages show it. The Sender and the title are escaped by React.
 */
export function TransferDetails({ transfer }: { transfer: TransferDetailsData }) {
  const items: [string, string][] = [
    ["Data", formatCalendarDate(transfer.transferDate)],
    ["Kwota", formatMoney(transfer.amountMinor, transfer.currency)],
    ["Nadawca", transfer.sender],
    ["Tytuł", transfer.title],
  ];
  return (
    <dl className="grid w-full max-w-2xl grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-xl border bg-card p-4 text-sm sm:p-6">
      {items.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="font-semibold">{term}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
