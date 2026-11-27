import type { DuesLedger, SpreadRow } from "./dues-ledger.ts";
import type { DuesYear } from "./dues-year.ts";
import type { Money } from "./money.ts";

/**
 * R04, R05, R09: the row the settle form offers for one Member. Searches from the year after
 * `after`, or from `ledger.startYear` when `after` is null, and returns the oldest year up to
 * `lastYear` that still owes something, with what it owes capped at `remainder` (0 when
 * nothing is left to assign). `null` when no such year exists.
 *
 * `after` is the latest year among the Member's rows in the form, so every year searched lies
 * after it and no row's year is offered twice (P07). R04 and R05 are by year order, so there
 * is no `today`. The caller makes sure `remainder` is in the Rate schedule's currency.
 */
export function offerAllocation(
  ledger: DuesLedger,
  after: DuesYear | null,
  remainder: Money,
  lastYear: DuesYear,
): SpreadRow | null {
  const from = after === null ? ledger.startYear : Math.max(after + 1, ledger.startYear);
  for (let year = from as DuesYear; year <= lastYear; year = (year + 1) as DuesYear) {
    const { due } = ledger.yearDues(year);
    if (due > 0) return { year, amount: Math.min(due, Math.max(0, remainder)) as Money };
  }
  return null;
}
