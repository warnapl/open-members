import { err, ok, type Result } from "./result.ts";

declare const calendarDateBrand: unique symbol;

/**
 * A day in the calendar, without a time or a time zone, as `YYYY-MM-DD`. ISO dates order
 * as text, so two of them compare with `<` and `>`.
 */
export type CalendarDate = string & { readonly [calendarDateBrand]: true };

export type CalendarDateError = "calendar_date.invalid";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
// Nothing in a club's bank history predates 1900, and the range keeps every date inside
// JavaScript's and PostgreSQL's ranges.
const MIN_YEAR = 1900;
const MAX_YEAR = 9999;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/**
 * Accepts exactly `YYYY-MM-DD` with a year from 1900 to 9999, a month from 1 to 12 and a
 * day that exists in that month under the Gregorian leap-year rule. Arithmetic only: it
 * never reads the clock.
 */
export function calendarDateFromIso(value: string): Result<CalendarDate, CalendarDateError> {
  const match = ISO_DATE.exec(value);
  if (!match) return err("calendar_date.invalid");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR) return err("calendar_date.invalid");
  if (month < 1 || month > 12) return err("calendar_date.invalid");
  if (day < 1 || day > daysInMonth(year, month)) return err("calendar_date.invalid");
  return ok(value as CalendarDate);
}
