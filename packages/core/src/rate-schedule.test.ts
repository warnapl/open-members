import { describe, expect, it } from "vitest";
import { calendarDateFromIso, type CalendarDate } from "./calendar-date.ts";
import { currencyFromCode, type CurrencyCode } from "./currency.ts";
import { duesYearFromNumber, type DuesYear } from "./dues-year.ts";
import { moneyFromMinorUnits, type Money } from "./money.ts";
import {
  rateSchedule,
  yearlyRateFromMonthly,
  type RateSchedule,
  type RateStep,
} from "./rate-schedule.ts";

const unwrap = <T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T => {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
};

const PLN = unwrap(currencyFromCode("PLN"));
// A second code that passes the CurrencyCode brand; the table has only PLN today.
const EUR = "EUR" as CurrencyCode;
const date = (iso: string): CalendarDate => unwrap(calendarDateFromIso(iso));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const year = (value: number): DuesYear => unwrap(duesYearFromNumber(value));

const step = (validFrom: string, rate: number, currency: CurrencyCode = PLN): RateStep => ({
  validFrom: date(validFrom),
  rate: money(rate),
  currency,
});

const schedule = (...steps: RateStep[]): RateSchedule => unwrap(rateSchedule(steps));

describe("rateSchedule", () => {
  it("applies one Rate to every year, before and after its start (D01)", () => {
    const rates = schedule(step("2025-01-01", 12_000));
    expect(rates.currency).toBe(PLN);
    expect([2000, 2024, 2025, 2026, 2099].map((y) => rates.rateFor(year(y)))).toEqual([
      12_000, 12_000, 12_000, 12_000, 12_000,
    ]);
  });

  it("takes the latest step on or before the year's 1 January, whatever the input order", () => {
    const rates = schedule(
      step("2028-01-01", 15_000),
      step("2025-01-01", 12_000),
      step("2030-01-01", 18_000),
    );
    expect(
      [2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031].map((y) => rates.rateFor(year(y))),
    ).toEqual([12_000, 12_000, 12_000, 12_000, 15_000, 15_000, 18_000, 18_000]);
  });

  it("leaves 2026 and 2027 unchanged when a second Rate starts in 2028", () => {
    const before = schedule(step("2026-01-01", 12_000));
    const after = schedule(step("2026-01-01", 12_000), step("2028-01-01", 15_000));
    for (const y of [2026, 2027]) {
      expect(after.rateFor(year(y))).toBe(before.rateFor(year(y)));
    }
    expect(after.rateFor(year(2028))).toBe(15_000);
  });

  it.each<[string, RateStep[], string]>([
    ["no steps", [], "rates.empty"],
    ["a step not on 1 January", [step("2026-02-01", 12_000)], "rates.invalid_step"],
    ["a step on 31 December", [step("2025-12-31", 12_000)], "rates.invalid_step"],
    ["a zero rate", [step("2026-01-01", 0)], "rates.invalid_step"],
    [
      "two steps on one date",
      [step("2026-01-01", 12_000), step("2026-01-01", 15_000)],
      "rates.duplicate_step",
    ],
    [
      "steps in different currencies",
      [step("2026-01-01", 12_000), step("2028-01-01", 15_000, EUR)],
      "rates.currency_mismatch",
    ],
  ])("refuses %s", (_case, steps, error) => {
    expect(rateSchedule(steps)).toEqual({ ok: false, error });
  });
});

describe("yearlyRateFromMonthly", () => {
  it.each([
    [1, 12],
    [1_000, 12_000],
    [1_050, 12_600],
    [Math.floor(Number.MAX_SAFE_INTEGER / 12), Math.floor(Number.MAX_SAFE_INTEGER / 12) * 12],
  ])("stores %d a month as %d a year (D58)", (monthly, yearly) => {
    expect(yearlyRateFromMonthly(money(monthly))).toEqual({ ok: true, value: yearly });
  });

  it.each([
    [0, "rate.not_positive"],
    [Math.floor(Number.MAX_SAFE_INTEGER / 12) + 1, "rate.yearly_too_large"],
    [Number.MAX_SAFE_INTEGER, "rate.yearly_too_large"],
  ])("refuses %d a month with %s", (monthly, error) => {
    expect(yearlyRateFromMonthly(money(monthly))).toEqual({ ok: false, error });
  });
});
