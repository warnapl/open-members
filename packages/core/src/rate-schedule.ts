import type { CalendarDate } from "./calendar-date.ts";
import type { CurrencyCode } from "./currency.ts";
import type { DuesYear } from "./dues-year.ts";
import type { Money } from "./money.ts";
import { err, ok, type Result } from "./result.ts";

/** One stored Rate (a `dues_rates` row): the yearly dues from `validFrom` onwards. */
export interface RateStep {
  /** A 1 January (R01). */
  readonly validFrom: CalendarDate;
  /** Positive, minor units of `currency`. */
  readonly rate: Money;
  readonly currency: CurrencyCode;
}

/** An Organization's Rates by year (R01, D01, spec Q2). */
export interface RateSchedule {
  readonly currency: CurrencyCode;
  /**
   * The Rate of the latest step on or before 1 January of `year`. The earliest step also
   * covers the years before it, so no year is without a Rate.
   */
  rateFor(year: DuesYear): Money;
}

export type RateScheduleError =
  | "rates.empty"
  /** `validFrom` is not a 1 January, or the rate is not positive. */
  | "rates.invalid_step"
  | "rates.duplicate_step"
  | "rates.currency_mismatch";

function compareText(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

/**
 * Builds a schedule from stored Rate steps in any order. Refuses no steps, a step that does
 * not start on 1 January or has no positive rate, two steps on one date, and steps in
 * different currencies, checked in that order.
 */
export function rateSchedule(steps: readonly RateStep[]): Result<RateSchedule, RateScheduleError> {
  const first = steps[0];
  if (first === undefined) return err("rates.empty");
  if (steps.some((step) => !step.validFrom.endsWith("-01-01") || step.rate <= 0)) {
    return err("rates.invalid_step");
  }
  // Newest first, so `rateFor` takes the first step that has started. ISO dates order as
  // text; equal dates sort next to each other, so a duplicate sits beside its twin.
  const sorted = [...steps].sort((a, b) => compareText(b.validFrom, a.validFrom));
  if (sorted.some((step, index) => index > 0 && step.validFrom === sorted[index - 1]?.validFrom)) {
    return err("rates.duplicate_step");
  }
  if (steps.some((step) => step.currency !== first.currency)) {
    return err("rates.currency_mismatch");
  }

  const earliest = sorted[sorted.length - 1] ?? first;
  return ok({
    currency: first.currency,
    rateFor(year: DuesYear): Money {
      const yearStart = `${year}-01-01`;
      const step = sorted.find((candidate) => candidate.validFrom <= yearStart) ?? earliest;
      return step.rate;
    },
  });
}

export type YearlyRateError = "rate.not_positive" | "rate.yearly_too_large";

/**
 * The yearly Rate stored for a Rate entered per month (D58): twelve times it. Refuses a
 * monthly Rate that is not positive, and one whose twelvefold is not a safe integer, the
 * range `Money` and `dues_rates.amount_minor` hold (ADR-0004).
 */
export function yearlyRateFromMonthly(monthlyMinor: Money): Result<Money, YearlyRateError> {
  if (monthlyMinor <= 0) return err("rate.not_positive");
  const yearlyMinor = monthlyMinor * 12;
  if (!Number.isSafeInteger(yearlyMinor)) return err("rate.yearly_too_large");
  return ok(yearlyMinor as Money);
}
