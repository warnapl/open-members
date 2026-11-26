import type { CalendarDate } from "./calendar-date.ts";
import { err, ok, type Result } from "./result.ts";

declare const duesYearBrand: unique symbol;

/**
 * A dues year: a calendar year (R01), from 1900 to 9999 like a `CalendarDate`. The Rate can
 * differ between years; a `RateSchedule` says which Rate applies.
 */
export type DuesYear = number & { readonly [duesYearBrand]: true };

export type DuesYearError = "dues_year.invalid";

const MIN_YEAR = 1900;
const MAX_YEAR = 9999;
/** How far ahead of a Transfer's year an advance payment may reach (prototype P10). */
const ALLOCATABLE_YEARS_AHEAD = 10;

export function duesYearFromNumber(value: number): Result<DuesYear, DuesYearError> {
  if (!Number.isInteger(value) || value < MIN_YEAR || value > MAX_YEAR) {
    return err("dues_year.invalid");
  }
  return ok(value as DuesYear);
}

/** The dues year a day belongs to: `2026-05-10` → 2026. */
export function duesYearOf(date: CalendarDate): DuesYear {
  // A CalendarDate is `YYYY-MM-DD` with a year from 1900 to 9999.
  return Number(date.slice(0, 4)) as DuesYear;
}

/** The last day of a dues year, the value a paid-through date takes: 2026 → `2026-12-31`. */
export function lastDayOfDuesYear(year: DuesYear): CalendarDate {
  return `${year}-12-31` as CalendarDate;
}

/** The newest year a Transfer may pay for: its year + 10, at most 9999 (prototype P10). */
export function lastAllocatableYear(transferDate: CalendarDate): DuesYear {
  return Math.min(duesYearOf(transferDate) + ALLOCATABLE_YEARS_AHEAD, MAX_YEAR) as DuesYear;
}
