import { describe, expect, it } from "vitest";
import { calendarDateFromIso } from "./calendar-date.ts";
import { currencyFromCode, type CurrencyCode } from "./currency.ts";
import type { Allocation } from "./dues-ledger.ts";
import { summarizeDues, type DuesSummary } from "./dues-summary.ts";
import { duesYearFromNumber, type DuesYear } from "./dues-year.ts";
import { memberId, organizationId, transferId } from "./ids.ts";
import { moneyFromMinorUnits, type Money } from "./money.ts";
import { rateSchedule, type RateSchedule } from "./rate-schedule.ts";

const unwrap = <T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T => {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
};

const PLN = unwrap(currencyFromCode("PLN"));
const EUR = "EUR" as CurrencyCode;
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const year = (value: number): DuesYear => unwrap(duesYearFromNumber(value));

const RATE_120: RateSchedule = unwrap(
  rateSchedule([
    { validFrom: unwrap(calendarDateFromIso("2021-01-01")), rate: money(12_000), currency: PLN },
  ]),
);

/** `[transfer, year, amount]` Allocations of one Member. */
const allocations = (...rows: [string, number, number][]): Allocation[] =>
  rows.map(([transfer, duesYear, amount]) => ({
    transferId: transferId(transfer),
    memberId: memberId("ewa"),
    duesYear: year(duesYear),
    amount: money(amount),
    currency: PLN,
    rate: money(12_000),
  }));

const summarize = (duesStartDate: string, memberAllocations: Allocation[]) =>
  summarizeDues(
    {
      memberId: memberId("ewa"),
      organizationId: organizationId("org-a"),
      duesStartDate: unwrap(calendarDateFromIso(duesStartDate)),
      allocations: memberAllocations,
    },
    RATE_120,
  );

/** The summary as plain numbers: `[from, to]` ranges and `[year, due]` partial years. */
const plain = (summary: DuesSummary) => ({
  paid: summary.paid.map(({ from, to }) => [from, to]),
  partial: summary.partial.map(({ year: partialYear, due }) => [partialYear, due]),
});

/** Every year from `from` to `to`, fully paid, each by its own Transfer. */
const fullYears = (from: number, to: number): [string, number, number][] =>
  Array.from({ length: to - from + 1 }, (_, index) => [`t${from + index}`, from + index, 12_000]);

describe("summarizeDues: paid years and partial years (R06, D33, Q2)", () => {
  it.each<[string, string, [string, number, number][], number[][], number[][]]>([
    ["nothing allocated: no range and no partial year", "2021-01-01", [], [], []],
    ["2021–2025 fully paid: one range", "2021-03-15", fullYears(2021, 2025), [[2021, 2025]], []],
    [
      "2024 empty between paid years: two ranges",
      "2021-01-01",
      [...fullYears(2021, 2023), ["t5", 2025, 12_000]],
      [
        [2021, 2023],
        [2025, 2025],
      ],
      [],
    ],
    [
      "2024 partial between paid years: two ranges and one partial year",
      "2021-01-01",
      [...fullYears(2021, 2023), ["t4", 2024, 6_000], ["t5", 2025, 12_000]],
      [
        [2021, 2023],
        [2025, 2025],
      ],
      [[2024, 6_000]],
    ],
    [
      "two Allocations from two Transfers complete one year (R06)",
      "2026-01-01",
      [
        ["t1", 2026, 6_000],
        ["t2", 2026, 6_000],
      ],
      [[2026, 2026]],
      [],
    ],
    [
      "several partial years, oldest first, whatever the input order",
      "2025-01-01",
      [
        ["t2", 2026, 10_000],
        ["t1", 2025, 6_000],
      ],
      [],
      [
        [2025, 6_000],
        [2026, 2_000],
      ],
    ],
    [
      "a partial year after a paid run, as on the card's demo Member",
      "2021-01-01",
      [...fullYears(2021, 2025), ["t6", 2026, 6_000]],
      [[2021, 2025]],
      [[2026, 6_000]],
    ],
    [
      "years paid ahead count like any other (E6)",
      "2026-01-01",
      fullYears(2026, 2030),
      [[2026, 2030]],
      [],
    ],
    [
      "an Allocation before the start year is ignored (E4)",
      "2026-01-01",
      [
        ["t1", 2025, 12_000],
        ["t2", 2025, 12_000],
        ["t3", 2026, 12_000],
      ],
      [[2026, 2026]],
      [],
    ],
    [
      "a paid year after an unpaid start year is still listed",
      "2024-01-01",
      [["t1", 2026, 12_000]],
      [[2026, 2026]],
      [],
    ],
  ])("%s", (_case, start, memberAllocations, paid, partial) => {
    const summary = unwrap(summarize(start, allocations(...memberAllocations)));
    expect(plain(summary)).toEqual({ paid, partial });
  });

  it("gives each partial year its rate, what was allocated and what is still due", () => {
    const summary = unwrap(summarize("2026-01-01", allocations(["t1", 2026, 6_000])));
    expect(summary.partial).toEqual([{ year: 2026, rate: 12_000, allocated: 6_000, due: 6_000 }]);
  });

  it("refuses an Allocation in another currency with the ledger's code", () => {
    const [allocation] = allocations(["t1", 2026, 12_000]);
    if (!allocation) throw new Error("no allocation");
    expect(summarize("2026-01-01", [{ ...allocation, currency: EUR }])).toEqual({
      ok: false,
      error: "dues.currency_mismatch",
    });
  });
});
