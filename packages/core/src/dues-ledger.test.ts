import { describe, expect, it } from "vitest";
import { calendarDateFromIso } from "./calendar-date.ts";
import { currencyFromCode, type CurrencyCode } from "./currency.ts";
import {
  duesLedger,
  spreadExcess,
  type Allocation,
  type DuesLedger,
  type SpreadRow,
} from "./dues-ledger.ts";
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

const RATE_120 = rates(["2025-01-01", 12_000]);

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

const ledger = (
  duesStartDate: string,
  memberAllocations: Allocation[] = [],
  schedule: RateSchedule = RATE_120,
): DuesLedger =>
  unwrap(
    duesLedger(
      {
        memberId: memberId("ewa"),
        organizationId: organizationId("org-a"),
        duesStartDate: unwrap(calendarDateFromIso(duesStartDate)),
        allocations: memberAllocations,
      },
      schedule,
    ),
  );

const rows = (...entries: [number, number][]): SpreadRow[] =>
  entries.map(([y, amount]) => ({ year: year(y), amount: money(amount) }));

describe("duesLedger: the paid-through date (R06)", () => {
  it.each<[string, string, [string, number, number][], string | null]>([
    ["nothing allocated", "2026-01-01", [], null],
    ["the start year fully paid", "2026-01-01", [["t1", 2026, 12_000]], "2026-12-31"],
    ["the start year half paid", "2026-01-01", [["t1", 2026, 6_000]], null],
    [
      "60 zł for the next year does not move it",
      "2025-01-01",
      [
        ["t1", 2025, 12_000],
        ["t2", 2026, 6_000],
      ],
      "2025-12-31",
    ],
    [
      "a second 60 zł from another Transfer completes the year",
      "2025-01-01",
      [
        ["t1", 2025, 12_000],
        ["t2", 2026, 6_000],
        ["t3", 2026, 6_000],
      ],
      "2026-12-31",
    ],
    [
      "an unpaid start year, whatever later years hold",
      "2026-01-01",
      [
        ["t1", 2027, 12_000],
        ["t1", 2028, 12_000],
      ],
      null,
    ],
    [
      "a gap stops the run at the year before it",
      "2026-01-01",
      [
        ["t1", 2026, 12_000],
        ["t2", 2028, 12_000],
      ],
      "2026-12-31",
    ],
    [
      "an Allocation before the start year does not count",
      "2026-01-01",
      [["t1", 2025, 12_000]],
      null,
    ],
    [
      "advance payments for the following years (R05)",
      "2026-01-01",
      [
        ["t1", 2026, 12_000],
        ["t1", 2027, 12_000],
        ["t1", 2028, 12_000],
      ],
      "2028-12-31",
    ],
  ])("%s", (_case, start, memberAllocations, expected) => {
    expect(ledger(start, allocations(...memberAllocations)).paidThrough).toBe(expected);
  });

  it("stops at the latest supported dues year when it is fully paid", () => {
    const requestedYears: DuesYear[] = [];
    const schedule: RateSchedule = {
      currency: PLN,
      rateFor: (duesYear) => {
        requestedYears.push(duesYear);
        return RATE_120.rateFor(duesYear);
      },
    };

    const finalYearLedger = ledger("9999-01-01", allocations(["t1", 9999, 12_000]), schedule);
    expect(finalYearLedger.paidThrough).toBe("9999-12-31");
    expect(requestedYears).toEqual([9999]);
  });

  it("covers a skipped year with a January 2027 Transfer (R04)", () => {
    const before = allocations(["t2025", 2025, 12_000]);
    expect(ledger("2025-01-01", before).paidThrough).toBe("2025-12-31");
    const after = [...before, ...allocations(["t-2027-01", 2026, 12_000])];
    expect(ledger("2025-01-01", after).paidThrough).toBe("2026-12-31");
  });

  it("counts each year at its own Rate when a higher Rate starts in 2028", () => {
    const schedule = rates(["2025-01-01", 12_000], ["2028-01-01", 15_000]);
    const memberLedger = ledger(
      "2026-01-01",
      allocations(["t1", 2026, 12_000], ["t1", 2027, 12_000], ["t1", 2028, 12_000]),
      schedule,
    );
    expect(memberLedger.paidThrough).toBe("2027-12-31");
    expect(memberLedger.yearDues(year(2028))).toEqual({
      year: 2028,
      rate: 15_000,
      allocated: 12_000,
      due: 3_000,
    });
  });
});

describe("duesLedger: dues per year", () => {
  it("starts at the year of the dues start date", () => {
    expect(ledger("2026-01-10").startYear).toBe(2026);
  });

  it("owes the full Rate for a start date in mid-year (N03)", () => {
    const memberLedger = ledger("2026-07-15", allocations(["t1", 2026, 6_000]));
    expect(memberLedger.startYear).toBe(2026);
    expect(memberLedger.yearDues(year(2026))).toEqual({
      year: 2026,
      rate: 12_000,
      allocated: 6_000,
      due: 6_000,
    });
  });

  it("owes nothing before the start year but still reports what was allocated there", () => {
    const memberLedger = ledger("2026-01-01", allocations(["t1", 2025, 12_000]));
    expect(memberLedger.yearDues(year(2025))).toEqual({
      year: 2025,
      rate: 0,
      allocated: 12_000,
      due: 0,
    });
    expect(memberLedger.yearDues(year(2024))).toEqual({
      year: 2024,
      rate: 0,
      allocated: 0,
      due: 0,
    });
  });

  it("never reports a negative amount due", () => {
    const memberLedger = ledger("2026-01-01", allocations(["t1", 2026, 15_000]));
    expect(memberLedger.yearDues(year(2026)).due).toBe(0);
  });

  it("sums Allocations of one year from several Transfers (R02, R03)", () => {
    const memberLedger = ledger(
      "2026-01-01",
      allocations(["t1", 2026, 3_000], ["t2", 2026, 4_000], ["t3", 2027, 1_000]),
    );
    expect(memberLedger.yearDues(year(2026))).toMatchObject({ allocated: 7_000, due: 5_000 });
    expect(memberLedger.yearDues(year(2027))).toMatchObject({ allocated: 1_000, due: 11_000 });
  });

  it("refuses an Allocation in another currency than the Rate's (ADR-0004)", () => {
    const euro: Allocation = { ...allocations(["t1", 2026, 12_000])[0]!, currency: EUR };
    expect(
      duesLedger(
        {
          memberId: memberId("ewa"),
          organizationId: organizationId("org-a"),
          duesStartDate: unwrap(calendarDateFromIso("2026-01-01")),
          allocations: [euro],
        },
        RATE_120,
      ),
    ).toEqual({ ok: false, error: "dues.currency_mismatch" });
  });
});

describe("spreadExcess (R09)", () => {
  const LAST_YEAR = year(2036);

  it.each<
    [string, [string, number, number][], [number, number][], [number, number], number, unknown]
  >([
    [
      "keeps an amount within what is due",
      [],
      [],
      [2026, 6_000],
      2036,
      { rows: rows([2026, 6_000]), moved: [] },
    ],
    [
      "moves 240 zł for one year on to the next",
      [],
      [],
      [2026, 24_000],
      2036,
      { rows: rows([2026, 12_000], [2027, 12_000]), moved: rows([2027, 12_000]) },
    ],
    [
      "skips a year already fully paid",
      [["t1", 2027, 12_000]],
      [],
      [2026, 24_000],
      2036,
      { rows: rows([2026, 12_000], [2028, 12_000]), moved: rows([2028, 12_000]) },
    ],
    [
      "caps a partly paid year at what it still owes",
      [["t1", 2026, 6_000]],
      [],
      [2026, 12_000],
      2036,
      { rows: rows([2026, 6_000], [2027, 6_000]), moved: rows([2027, 6_000]) },
    ],
    [
      "spreads over several years, oldest first",
      [],
      [],
      [2026, 30_000],
      2036,
      {
        rows: rows([2026, 12_000], [2027, 12_000], [2028, 6_000]),
        moved: rows([2027, 12_000], [2028, 6_000]),
      },
    ],
    [
      "tops up a following year that already has a row instead of adding one",
      [],
      [[2027, 6_000]],
      [2026, 24_000],
      2036,
      {
        rows: rows([2026, 12_000], [2027, 12_000], [2028, 6_000]),
        moved: rows([2027, 6_000], [2028, 6_000]),
      },
    ],
    [
      "counts the Member's other rows for the same year",
      [],
      [[2026, 6_000]],
      [2026, 12_000],
      2036,
      { rows: rows([2026, 6_000], [2026, 6_000], [2027, 6_000]), moved: rows([2027, 6_000]) },
    ],
    [
      "tops up only the first of two rows of one year",
      [],
      [
        [2027, 3_000],
        [2027, 3_000],
      ],
      [2026, 18_000],
      2036,
      {
        rows: rows([2026, 12_000], [2027, 9_000], [2027, 3_000]),
        moved: rows([2027, 6_000]),
      },
    ],
    [
      "returns the rows oldest year first",
      [],
      [[2030, 1_000]],
      [2026, 13_000],
      2036,
      { rows: rows([2026, 12_000], [2027, 1_000], [2030, 1_000]), moved: rows([2027, 1_000]) },
    ],
    [
      "leaves an excess past the last year on the original row (P10)",
      [],
      [],
      [2026, 36_000],
      2027,
      { rows: rows([2026, 24_000], [2027, 12_000]), moved: rows([2027, 12_000]) },
    ],
    [
      "moves nothing when the row's year is the last year",
      [],
      [],
      [2036, 24_000],
      2036,
      { rows: rows([2036, 24_000]), moved: [] },
    ],
    [
      "moves everything from a year before the start to the start year",
      [],
      [],
      [2025, 12_000],
      2036,
      { rows: rows([2025, 0], [2026, 12_000]), moved: rows([2026, 12_000]) },
    ],
  ])("%s", (_case, memberAllocations, pending, [rowYear, rowAmount], lastYear, expected) => {
    const memberLedger = ledger("2026-01-01", allocations(...memberAllocations));
    const row = { year: year(rowYear), amount: money(rowAmount) };
    expect(spreadExcess(memberLedger, rows(...pending), row, year(lastYear))).toEqual(expected);
  });

  it("does not change the ledger or the pending rows", () => {
    const memberLedger = ledger("2026-01-01");
    const pending = rows([2027, 6_000]);
    spreadExcess(memberLedger, pending, { year: year(2026), amount: money(24_000) }, LAST_YEAR);
    expect(pending).toEqual(rows([2027, 6_000]));
    expect(memberLedger.yearDues(year(2027)).due).toBe(12_000);
  });

  it("skips a year when pending rows together exceed the Money range", () => {
    const memberLedger = ledger("2026-01-01");
    const pending = rows([2027, Number.MAX_SAFE_INTEGER], [2027, 1]);

    expect(
      spreadExcess(memberLedger, pending, { year: year(2026), amount: money(24_000) }, LAST_YEAR),
    ).toEqual({
      rows: rows([2026, 12_000], [2027, Number.MAX_SAFE_INTEGER], [2027, 1], [2028, 12_000]),
      moved: rows([2028, 12_000]),
    });
  });
});
