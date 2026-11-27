import { formatCalendarDate } from "@/features/dates/format";
import { formatMoney } from "@/features/money/format";
import type { OwnPayment } from "../queries";

const cell = "px-2 py-2 align-top sm:px-3";

/**
 * „Historia wpłat” (transfer history spec, Component): the Transfers the board settled for the
 * Member, with only the Member's own part of each. Presentational: the page loads the data,
 * which holds no Sender or title (Q2). No year status or amount still due (Q3), so nothing
 * here takes a status colour. Every amount is formatted in its own row's currency (ADR-0004).
 * Three short columns, the years wrapping, fit 360 px without scrolling.
 */
export function PaymentHistory({ payments }: { payments: OwnPayment[] }) {
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <p className="text-muted-foreground">
        Tu widzisz przelewy rozliczone przez zarząd na Twoje składki. Jeśli przelew opłacał też
        składki innych osób, widzisz tylko swoją część.
      </p>
      {payments.length === 0 ? (
        <p>Nie ma jeszcze rozliczonych wpłat. Przelew pojawi się tutaj, gdy zarząd go rozliczy.</p>
      ) : (
        <div className="w-full overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-sm">
            <caption className="px-2 py-2 text-left font-semibold sm:px-3">
              Rozliczone wpłaty
            </caption>
            <thead className="bg-muted text-left">
              <tr>
                <th scope="col" className={`${cell} font-semibold`}>
                  Data przelewu
                </th>
                <th scope="col" className={`${cell} text-right font-semibold`}>
                  Kwota
                </th>
                <th scope="col" className={`${cell} font-semibold`}>
                  Na składki za
                </th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment, index) => (
                // The rows have no id (the DTO holds none) and never reorder within a render.
                <tr key={`${payment.transferDate}-${index}`} className="border-t border-border">
                  <td className={`${cell} whitespace-nowrap`}>
                    <time dateTime={payment.transferDate}>
                      {formatCalendarDate(payment.transferDate)}
                    </time>
                  </td>
                  <td className={`${cell} text-right whitespace-nowrap tabular-nums`}>
                    {formatMoney(payment.total, payment.currency)}
                  </td>
                  <td className={cell}>
                    <ul className="grid gap-1">
                      {payment.years.map((year) => (
                        <li key={year.year} className="tabular-nums">
                          {`${year.year} – ${formatMoney(year.amount, payment.currency)}`}
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
