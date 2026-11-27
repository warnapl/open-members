import { describe, expect, it } from "vitest";
import { offerAllocation } from "./allocation-offer.ts";
import { calendarDateFromIso } from "./calendar-date.ts";
import { currencyFromCode } from "./currency.ts";
import { duesLedger, type Allocation, type DuesLedger } from "./dues-ledger.ts";
import { duesYearFromNumber, type DuesYear } from "./dues-year.ts";
import { memberId, organizationId, transferId } from "./ids.ts";
import { moneyFromMinorUnits, type Money } from "./money.ts";
import { rateSchedule, type RateSchedule } from "./rate-schedule.ts";

const unwrap = <T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T => {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
};

const PLN = unwrap(currencyFromCode("PLN"));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const year = (value: number): DuesYear => unwrap(duesYearFromNumber(value));

const rates = (...steps: [string, number][]): RateSchedule =>
  unwrap(
    rateSchedule(
      steps.map(([validFrom, rate]) => ({
        validFrom: unwrap(calendarDateFromIso(validFrom)),
        rate: money(rate),
        currency: PLN,
      })),
    ),
  );

const RATE_120 = rates(["2020-01-01", 12_000]);

/** A Member's ledger from a start date and `[year, amount]` Allocations. */
const ledger = (
  duesStartDate: string,
  paid: [number, number][] = [],
  schedule: RateSchedule = RATE_120,
): DuesLedger =>
  unwrap(
    duesLedger(
      {
        memberId: memberId("ewa"),
        organizationId: organizationId("org-a"),
        duesStartDate: unwrap(calendarDateFromIso(duesStartDate)),
        allocations: paid.map(([duesYear, amount]): Allocation => ({
          transferId: transferId("t1"),
          memberId: memberId("ewa"),
          duesYear: year(duesYear),
          amount: money(amount),
          currency: PLN,
          rate: money(12_000),
        })),
      },
      schedule,
    ),
  );

describe("offerAllocation", () => {
  it.each<
    [
      name: string,
      ledger: DuesLedger,
      after: number | null,
      remainder: number,
      lastYear: number,
      expected: [number, number] | null,
    ]
  >([
    [
      // The brief's R04 example: a January 2027 Transfer has lastYear 2037.
      "offers the oldest unpaid year, not the Transfer's year (R04)",
      ledger("2024-03-01", [
        [2024, 12_000],
        [2025, 12_000],
      ]),
      null,
      12_000,
      2037,
      [2026, 12_000],
    ],
    [
      "offers the start year when nothing is paid",
      ledger("2026-01-10"),
      null,
      24_000,
      2036,
      [2026, 12_000],
    ],
    [
      "offers the year after the paid-through date for an advance payment (R05)",
      ledger("2025-01-01", [
        [2025, 12_000],
        [2026, 12_000],
      ]),
      null,
      24_000,
      2036,
      [2027, 12_000],
    ],
    [
      "offers the year after the latest row for „Dodaj rok” (R05)",
      ledger("2025-01-01", [
        [2025, 12_000],
        [2026, 12_000],
      ]),
      2027,
      12_000,
      2036,
      [2028, 12_000],
    ],
    [
      "offers what a partly paid year still owes",
      ledger("2026-01-01", [[2026, 6_000]]),
      null,
      24_000,
      2036,
      [2026, 6_000],
    ],
    [
      "skips a year paid in advance by an earlier Transfer",
      ledger("2026-01-01", [[2027, 12_000]]),
      2026,
      24_000,
      2036,
      [2028, 12_000],
    ],
    [
      "caps the amount at a remainder smaller than the due (R09)",
      ledger("2026-01-01"),
      null,
      5_000,
      2036,
      [2026, 5_000],
    ],
    [
      "offers the year with 0 when nothing is left to assign",
      ledger("2026-01-01"),
      null,
      0,
      2036,
      [2026, 0],
    ],
    [
      "searches after `after` even when `after` itself still owes something",
      ledger("2026-01-01"),
      2026,
      24_000,
      2036,
      [2027, 12_000],
    ],
    [
      "starts at the start year when `after` lies before it",
      ledger("2026-01-01"),
      2020,
      24_000,
      2036,
      [2026, 12_000],
    ],
    [
      "gives a later year that year's Rate",
      ledger("2026-01-01", [[2026, 12_000]], rates(["2020-01-01", 12_000], ["2027-01-01", 15_000])),
      null,
      24_000,
      2036,
      [2027, 15_000],
    ],
    [
      "offers the last year itself when it is the only one owing",
      ledger("2026-01-01"),
      2035,
      24_000,
      2036,
      [2036, 12_000],
    ],
    [
      "offers nothing when no year owes anything up to the last year",
      ledger("2035-01-01", [
        [2035, 12_000],
        [2036, 12_000],
      ]),
      null,
      12_000,
      2036,
      null,
    ],
    [
      "offers nothing when `after` is the last year",
      ledger("2026-01-01"),
      2036,
      12_000,
      2036,
      null,
    ],
    [
      "offers nothing when the start year is after the last year",
      ledger("2037-01-01"),
      null,
      12_000,
      2036,
      null,
    ],
  ])("%s", (_name, memberLedger, after, remainder, lastYear, expected) => {
    expect(
      offerAllocation(
        memberLedger,
        after === null ? null : year(after),
        money(remainder),
        year(lastYear),
      ),
    ).toEqual(expected === null ? null : { year: expected[0], amount: expected[1] });
  });

  it("never offers more than is still due, however large the remainder", () => {
    const offer = offerAllocation(
      ledger("2026-01-01", [[2026, 2_000]]),
      null,
      money(Number.MAX_SAFE_INTEGER),
      year(2036),
    );

    expect(offer).toEqual({ year: 2026, amount: 10_000 });
  });
});
