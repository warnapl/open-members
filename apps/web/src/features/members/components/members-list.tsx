import Link from "next/link";
import { formatPaidYears, formatPartialYears } from "../format";
import { formatMembershipNumber } from "../membership-number";
import type { MemberListPage, MemberListRow, MatrixPage } from "../queries";
import { DuesMatrix } from "./dues-matrix";
import { buttonVariants } from "@/components/ui/button";
import { membersPageHref } from "../routes";

const linkClass = buttonVariants({ variant: "outline" });

/**
 * The members list: one row per Member, in the compact „Lista” view (paid years as text) or
 * the „Lata” matrix (application-layout spec, D51). Presentational: the page loads the data.
 * Read only, with no search, filter or export (N02): the only links switch the view, the year
 * window or the page. A partly paid year is said in words, „Częściowo” and the amount still
 * due, so the attention colour only repeats it (D33). An empty list offers no view controls.
 */
export function MembersList({ list }: { list: MemberListPage | MatrixPage }) {
  if (list.total === 0) return <p>W organizacji nie ma jeszcze członków.</p>;
  const matrix = "window" in list;
  return (
    <div className="grid min-w-0 gap-4">
      <nav aria-label="Widok składek" className="flex gap-2">
        <Link
          href={membersPageHref(list.page)}
          aria-current={!matrix ? "page" : undefined}
          className={buttonVariants({ variant: matrix ? "outline" : "default" })}
        >
          Lista
        </Link>
        <Link
          href={membersPageHref(list.page, { year: matrix ? list.window.years[0] : undefined })}
          aria-current={matrix ? "page" : undefined}
          className={buttonVariants({ variant: matrix ? "default" : "outline" })}
        >
          Lata
        </Link>
      </nav>
      <section
        className="min-w-0 rounded-2xl border bg-card"
        aria-label={matrix ? "Składki według lat" : "Lista członków"}
      >
        {matrix ? <DuesMatrix list={list} /> : <CompactTable list={list} />}
        <MembersNavigation list={list} />
      </section>
    </div>
  );
}

function CompactTable({ list }: { list: MemberListPage }) {
  return (
    <div className="w-full overflow-x-auto rounded-t-2xl">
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

function MembersNavigation({ list }: { list: MemberListPage | MatrixPage }) {
  const { page, pageCount, total } = list;
  const matrix = "window" in list ? { year: list.window.years[0] } : undefined;
  return (
    <nav
      aria-label="Strony listy członków"
      className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 border-t p-4 text-sm"
    >
      {pageCount > 1 ? (
        <span>
          Strona {page} z {pageCount}
        </span>
      ) : null}
      <span>Członków: {total}</span>
      {page > 1 ? (
        <Link href={membersPageHref(page - 1, matrix)} className={linkClass}>
          Poprzednia strona
        </Link>
      ) : null}
      {page < pageCount ? (
        <Link href={membersPageHref(page + 1, matrix)} className={linkClass}>
          Następna strona
        </Link>
      ) : null}
    </nav>
  );
}
