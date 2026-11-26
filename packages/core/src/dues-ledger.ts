import type { CalendarDate } from "./calendar-date.ts";
import type { CurrencyCode } from "./currency.ts";
import { duesYearFromNumber, duesYearOf, lastDayOfDuesYear, type DuesYear } from "./dues-year.ts";
import type { MemberId, OrganizationId, TransferId } from "./ids.ts";
import { addMoney, ZERO, type Money } from "./money.ts";
import type { RateSchedule } from "./rate-schedule.ts";
import { err, ok, type Result } from "./result.ts";

/** The part of one Transfer given to one Member for one dues year. */
export interface Allocation {
  readonly transferId: TransferId;
  readonly memberId: MemberId;
  readonly duesYear: DuesYear;
  /** Positive, minor units of `currency`. */
  readonly amount: Money;
  readonly currency: CurrencyCode;
  /** The Rate of `duesYear` when the Allocation was saved (spec Q2); for the later R07 rule. */
  readonly rate: Money;
}

/** What the ledger needs to know about one Member. */
export interface MemberDues {
  readonly memberId: MemberId;
  readonly organizationId: OrganizationId;
  /** The day the Member starts owing dues; its year is the first dues year, at the full Rate. */
  readonly duesStartDate: CalendarDate;
  /** This Member's Allocations, from every Transfer. */
  readonly allocations: readonly Allocation[];
}

export interface YearDues {
  readonly year: DuesYear;
  readonly rate: Money;
  readonly allocated: Money;
  /** `rate − allocated`, never negative. */
  readonly due: Money;
}

export interface DuesLedger {
  readonly startYear: DuesYear;
  /** The last day of the last fully paid year with no unpaid year before it; `null` while the start year owes anything. */
  readonly paidThrough: CalendarDate | null;
  /** A year before `startYear` has a rate and a due of 0. */
  yearDues(year: DuesYear): YearDues;
}

export type DuesLedgerError = "dues.currency_mismatch";

/** One amount for one dues year, as a row of the settle form holds it. */
export interface SpreadRow {
  readonly year: DuesYear;
  readonly amount: Money;
}

function moneyMinus(a: Money, b: Money): Money {
  return Math.max(0, a - b) as Money;
}

function nextYear(year: DuesYear): DuesYear {
  return (year + 1) as DuesYear;
}

/**
 * A Member's dues by year (R01, R03–R06). Sums the Member's Allocations per year, starts at
 * the year of the dues start date and computes the paid-through date: the end of the last
 * year in the unbroken run of fully paid years from the start year (R06). No `today` is
 * needed: R04 and R05 are about year order, not the calendar. An Allocation before the
 * start year shows in that year's `allocated` but never counts towards the paid-through
 * date. Refuses Allocations in another currency than the schedule's (ADR-0004).
 */
export function duesLedger(
  member: MemberDues,
  rates: RateSchedule,
): Result<DuesLedger, DuesLedgerError> {
  const allocatedByYear = new Map<number, Money>();
  for (const allocation of member.allocations) {
    if (allocation.currency !== rates.currency) return err("dues.currency_mismatch");
    const sum = allocatedByYear.get(allocation.duesYear) ?? ZERO;
    allocatedByYear.set(allocation.duesYear, addMoney(sum, allocation.amount));
  }

  const startYear = duesYearOf(member.duesStartDate);

  const yearDues = (year: DuesYear): YearDues => {
    const allocated = allocatedByYear.get(year) ?? ZERO;
    const rate = year < startYear ? ZERO : rates.rateFor(year);
    return { year, rate, allocated, due: moneyMinus(rate, allocated) };
  };

  let paidThrough: CalendarDate | null = null;
  for (let year = startYear; yearDues(year).due === 0;) {
    paidThrough = lastDayOfDuesYear(year);
    const followingYear = duesYearFromNumber(year + 1);
    if (!followingYear.ok) break;
    year = followingYear.value;
  }

  return ok({ startYear, paidThrough, yearDues });
}

/**
 * R09's move in the settle form. Caps `row` at what is still due for its year after the
 * Member's `pending` rows, then gives the excess to the following years up to `lastYear`,
 * oldest first, skipping years with nothing due. A year that already has a pending row is
 * topped up (its first row), not duplicated. An excess left after `lastYear` stays on `row`,
 * which saving then refuses (`settlement.exceeds_due`, prototype P10).
 *
 * `rows` is the Member's rows after the move, oldest year first: the pending rows (topped up
 * where the excess went), the capped `row`, and a new row for each year that took excess and
 * had none. Rows of one year keep their input order, `row` after the pending ones. `moved`
 * lists what went to which year, for the status message.
 */
export function spreadExcess(
  ledger: DuesLedger,
  pending: readonly SpreadRow[],
  row: SpreadRow,
  lastYear: DuesYear,
): { readonly rows: readonly SpreadRow[]; readonly moved: readonly SpreadRow[] } {
  const remainingByYear = new Map<DuesYear, Money>();
  const stillDue = (year: DuesYear): Money =>
    remainingByYear.get(year) ?? ledger.yearDues(year).due;
  for (const other of pending) {
    remainingByYear.set(other.year, moneyMinus(stillDue(other.year), other.amount));
  }

  const kept = Math.min(row.amount, stillDue(row.year)) as Money;
  let excess = moneyMinus(row.amount, kept);
  const moved: SpreadRow[] = [];
  for (let year = nextYear(row.year); excess > 0 && year <= lastYear; year = nextYear(year)) {
    const amount = Math.min(excess, stillDue(year)) as Money;
    if (amount > 0) {
      moved.push({ year, amount });
      excess = moneyMinus(excess, amount);
    }
  }

  const toppedUp = new Set<number>();
  const rows: SpreadRow[] = pending.map((other) => {
    const extra = moved.find((entry) => entry.year === other.year);
    if (extra === undefined || toppedUp.has(other.year)) return other;
    toppedUp.add(other.year);
    return { year: other.year, amount: addMoney(other.amount, extra.amount) };
  });
  rows.push({ year: row.year, amount: addMoney(kept, excess) });
  for (const entry of moved) {
    if (!toppedUp.has(entry.year)) rows.push(entry);
  }
  // Array.prototype.sort is stable, so rows of one year keep their order.
  rows.sort((a, b) => a.year - b.year);
  return { rows, moved };
}
