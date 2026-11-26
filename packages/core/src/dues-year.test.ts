import { describe, expect, it } from "vitest";
import { calendarDateFromIso, type CalendarDate } from "./calendar-date.ts";
import {
  duesYearFromNumber,
  duesYearOf,
  lastAllocatableYear,
  lastDayOfDuesYear,
  type DuesYear,
} from "./dues-year.ts";

const date = (iso: string): CalendarDate => {
  const result = calendarDateFromIso(iso);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

const year = (value: number): DuesYear => {
  const result = duesYearFromNumber(value);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

describe("duesYearFromNumber", () => {
  it.each([1900, 2026, 9999])("accepts the calendar year %s", (input) => {
    expect(duesYearFromNumber(input)).toEqual({ ok: true, value: input });
  });

  it.each([1899, 10_000, 2026.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects %s as dues_year.invalid",
    (input) => {
      expect(duesYearFromNumber(input)).toEqual({ ok: false, error: "dues_year.invalid" });
    },
  );
});

describe("duesYearOf", () => {
  it.each([
    ["2026-01-01", 2026],
    ["2026-05-10", 2026],
    ["2026-12-31", 2026],
    ["1900-06-15", 1900],
  ])("puts %s in dues year %s", (iso, expected) => {
    expect(duesYearOf(date(iso))).toBe(expected);
  });
});

describe("lastDayOfDuesYear", () => {
  it.each([
    [2025, "2025-12-31"],
    [9999, "9999-12-31"],
  ])("ends dues year %s on %s", (input, expected) => {
    expect(lastDayOfDuesYear(year(input))).toBe(expected);
  });
});

describe("lastAllocatableYear", () => {
  it.each([
    ["2026-03-15", 2036],
    ["2027-01-05", 2037],
    ["9990-01-01", 9999],
    ["9995-07-01", 9999],
  ])("lets a Transfer of %s pay up to %s", (iso, expected) => {
    expect(lastAllocatableYear(date(iso))).toBe(expected);
  });
});
