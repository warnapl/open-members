import Link from "next/link";
import { formatPaidYears, formatPartialYears } from "../format";
import { formatMembershipNumber } from "../membership-number";
import type { MemberListPage, MemberListRow } from "../queries";
import { membersPageHref } from "../routes";

const linkClass = "font-medium underline underline-offset-4";

/**
 * The members list (members-list spec, section 5): one row per Member with the number, the
 * name and the dues years as text (D34), and the page navigation. Presentational: the page
 * loads the data. Read only, with no search, filter or export (N02): the only links are the
 * pager's. A partly paid year is said in words, „Częściowo” and the amount still due, so the
 * attention colour only repeats it (D33). Unpaid years show by their absence (P3).
 */
export function MembersList({ list }: { list: MemberListPage }) {
  if (list.total === 0) return <p>W organizacji nie ma jeszcze członków.</p>;

  return (
    <div className="flex flex-col items-start gap-4">
      {/* No minimum width: at 360 px the three columns wrap, so the years stay in view. The
          container still scrolls if a cell cannot wrap. */}
      <div className="w-full overflow-x-auto rounded-2xl border">
        <table className="w-full text-sm">
          <caption className="sr-only">
            Członkowie, strona {list.page} z {list.pageCount}
          </caption>
          <thead className="bg-muted text-left">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">
                Nr
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Nazwisko i imię
              </th>
              <th scope="col" className="px-3 py-2 font-semibold">
                Lata składkowe
              </th>
            </tr>
          </thead>
          <tbody>
            {list.rows.map((row) => (
              <MembersListRow key={row.membershipNumber} row={row} list={list} />
            ))}
          </tbody>
        </table>
      </div>
      <MembersNavigation list={list} />
    </div>
  );
}

function MembersListRow({ row, list }: { row: MemberListRow; list: MemberListPage }) {
  return (
    <tr className="border-t">
      <td className="px-3 py-2 align-top whitespace-nowrap tabular-nums">
        {formatMembershipNumber(row.membershipNumber)}
      </td>
      <td className="px-3 py-2 align-top wrap-anywhere">
        {row.lastName} {row.firstName}
      </td>
      <td className="px-3 py-2 align-top">
        <p>Opłacone: {formatPaidYears(row.paidYears)}</p>
        {row.partialYears.length > 0 ? (
          <p className="text-attention">
            Częściowo: {formatPartialYears(row.partialYears, list.currency)}
          </p>
        ) : null}
      </td>
    </tr>
  );
}

function MembersNavigation({ list }: { list: MemberListPage }) {
  const { page, pageCount, total } = list;
  return (
    <nav
      aria-label="Strony listy członków"
      className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 text-sm"
    >
      {pageCount > 1 ? (
        <span>
          Strona {page} z {pageCount}
        </span>
      ) : null}
      <span>Członków: {total}</span>
      {page > 1 ? (
        <Link href={membersPageHref(page - 1)} className={linkClass}>
          Poprzednia strona
        </Link>
      ) : null}
      {page < pageCount ? (
        <Link href={membersPageHref(page + 1)} className={linkClass}>
          Następna strona
        </Link>
      ) : null}
    </nav>
  );
}
