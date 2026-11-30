import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { formatMoney } from "@/features/money/format";
import { formatMembershipNumber } from "../membership-number";
import type { MatrixCell, MatrixPage } from "../queries";
import { membersPageHref } from "../routes";

const states = {
  paid: ["Opłacono", "text-success"],
  partial: ["Częściowo", "text-attention"],
  unpaid: ["Nieopłacono", "text-foreground"],
  future: ["Przyszły rok", "text-muted-foreground"],
  notApplicable: ["Nie dotyczy", "text-muted-foreground"],
} satisfies Record<MatrixCell["state"], [string, string]>;

function State({ state }: { state: MatrixCell["state"] }) {
  const [label, color] = states[state];
  return (
    <span className={`inline-block rounded-md border px-2 py-1 text-xs font-medium ${color}`}>
      {label}
    </span>
  );
}

export function DuesMatrix({ list }: { list: MatrixPage }) {
  const { years, previous, next } = list.window;
  const first = years[0];
  const last = years.at(-1);
  const linkClass = buttonVariants({ variant: "outline" });
  return (
    <>
      <div className="grid gap-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold tabular-nums">
            Składki według lat · {first === last ? first : `${first}–${last}`}
          </h2>
          <nav aria-label="Zakres lat" className="flex flex-wrap gap-2">
            {previous !== null && (
              <Link className={linkClass} href={membersPageHref(list.page, { year: previous })}>
                Poprzednie lata
              </Link>
            )}
            {next !== null && (
              <Link className={linkClass} href={membersPageHref(list.page, { year: next })}>
                Następne lata
              </Link>
            )}
          </nav>
        </div>
        <ul aria-label="Legenda" className="flex flex-wrap gap-2">
          {(Object.keys(states) as MatrixCell["state"][]).map((state) => (
            <li key={state}>
              <State state={state} />
            </li>
          ))}
        </ul>
      </div>
      <div
        className="max-w-full overflow-x-auto"
        role="region"
        aria-label="Tabela składek według lat"
        tabIndex={0}
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Składki według lat, strona {list.page} z {list.pageCount}
          </caption>
          <thead className="bg-muted">
            <tr>
              <th scope="col" className="min-w-36 bg-muted p-3 sm:sticky sm:left-0">
                Członek
              </th>
              {years.map((year) => (
                <th key={year} scope="col" className="min-w-32 p-3 tabular-nums">
                  {year}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.rows.map((row) => (
              <tr key={row.membershipNumber} className="border-t align-top">
                <th scope="row" className="bg-card p-3 wrap-anywhere sm:sticky sm:left-0">
                  <span className="block font-normal text-muted-foreground tabular-nums">
                    {formatMembershipNumber(row.membershipNumber)}
                  </span>
                  {row.lastName} {row.firstName}
                </th>
                {row.cells.map((cell, index) => (
                  <td key={years[index]} className="p-3">
                    <State state={cell.state} />
                    {cell.state === "partial" && (
                      <span className="mt-1 block text-xs text-attention tabular-nums">
                        Brakuje {formatMoney(cell.dueMinor, list.currency)}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
