import { duesLedger, type DuesLedgerError, type MemberDues, type YearDues } from "./dues-ledger.ts";
import type { DuesYear } from "./dues-year.ts";
import type { RateSchedule } from "./rate-schedule.ts";
import { ok, type Result } from "./result.ts";

/** An unbroken run of fully paid dues years; a single year has `from === to`. */
export interface PaidYearRange {
  readonly from: DuesYear;
  readonly to: DuesYear;
}

/** The years the members list shows for one Member (members-list spec, section 1). */
export interface DuesSummary {
  /** Fully paid years as maximal runs, oldest first (R06, Q2). */
  readonly paid: readonly PaidYearRange[];
  /** Years with something allocated and something still due, oldest first (D33). */
  readonly partial: readonly YearDues[];
}

/**
 * The years the members list shows for one Member (R06, D33, D34). Looks only at years that
 * have an Allocation and are not before the start year: a year with nothing allocated is
 * neither paid nor partial, and an Allocation before the start year is ignored, as the
 * ledger ignores it for the paid-through date. A year with nothing due is paid; consecutive
 * paid years merge into one range, and an empty or partial year breaks the run. Years after
 * today count like any other: nothing here compares with the calendar. Returns the ledger's
 * error unchanged.
 */
export function summarizeDues(
  member: MemberDues,
  rates: RateSchedule,
): Result<DuesSummary, DuesLedgerError> {
  const ledger = duesLedger(member, rates);
  if (!ledger.ok) return ledger;
  const { startYear, yearDues } = ledger.value;

  const years = [...new Set(member.allocations.map((allocation) => allocation.duesYear))]
    .filter((year) => year >= startYear)
    .sort((a, b) => a - b);

  const paid: { from: DuesYear; to: DuesYear }[] = [];
  const partial: YearDues[] = [];
  let run: { from: DuesYear; to: DuesYear } | null = null;
  for (const year of years) {
    const dues = yearDues(year);
    if (dues.due > 0) {
      partial.push(dues);
      run = null;
    } else if (run !== null && run.to + 1 === year) {
      run.to = year;
    } else {
      run = { from: year, to: year };
      paid.push(run);
    }
  }

  return ok({ paid, partial });
}
