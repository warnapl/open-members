import { describe, expect, it } from "vitest";
import { calendarDateFromIso } from "./calendar-date.ts";
import { currencyFromCode, type CurrencyCode } from "./currency.ts";
import { duesLedger, spreadExcess, type Allocation, type MemberDues } from "./dues-ledger.ts";
import { duesYearFromNumber, type DuesYear } from "./dues-year.ts";
import { memberId, organizationId, transferId, type MemberId } from "./ids.ts";
import { moneyFromMinorUnits, type Money } from "./money.ts";
import { rateSchedule, type RateSchedule } from "./rate-schedule.ts";
import { settleTransfer, type ProposedAllocation } from "./settlement.ts";

const unwrap = <T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T => {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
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

const ORG_A = organizationId("org-a");
const ORG_B = organizationId("org-b");
const RATE_120 = rates(["2025-01-01", 12_000]);
const EWA = memberId("ewa");
const KUBA = memberId("kuba");
const OLA = memberId("ola");
const BARTEK_OF_B = memberId("bartek-of-b");
const TRANSFER = transferId("transfer-1");

const saved = (member: MemberId, duesYear: number, amount: number): Allocation => ({
  transferId: transferId("earlier"),
  memberId: member,
  duesYear: year(duesYear),
  amount: money(amount),
  currency: PLN,
  rate: money(12_000),
});

const member = (
  id: MemberId,
  duesStartDate: string,
  allocations: Allocation[] = [],
  organization = ORG_A,
): MemberDues => ({
  memberId: id,
  organizationId: organization,
  duesStartDate: unwrap(calendarDateFromIso(duesStartDate)),
  allocations,
});

const membersOf = (...list: MemberDues[]): ReadonlyMap<MemberId, MemberDues> =>
  new Map(list.map((m) => [m.memberId, m]));

/** Ewa and Kuba start in 2026 with nothing allocated; Ola starts in 2025. */
const DEMO_MEMBERS = membersOf(
  member(EWA, "2026-01-01"),
  member(KUBA, "2026-01-01"),
  member(OLA, "2025-01-01"),
  member(BARTEK_OF_B, "2026-01-01", [], ORG_B),
);

const rows = (...entries: [MemberId, number, number][]): ProposedAllocation[] =>
  entries.map(([id, duesYear, amount]) => ({
    memberId: id,
    duesYear: year(duesYear),
    amount: amount as Money,
  }));

const settle = (
  amount: number,
  proposed: ProposedAllocation[],
  options: {
    members?: ReadonlyMap<MemberId, MemberDues>;
    rates?: RateSchedule;
    currency?: CurrencyCode;
    lastYear?: number;
  } = {},
) =>
  settleTransfer({
    transfer: {
      id: TRANSFER,
      organizationId: ORG_A,
      amount: money(amount),
      currency: options.currency ?? PLN,
    },
    proposed,
    members: options.members ?? DEMO_MEMBERS,
    rates: options.rates ?? RATE_120,
    lastYear: year(options.lastYear ?? 2036),
  });

describe("settleTransfer: saving", () => {
  it("settles the demo scene: 240 zł as 120 zł to Ewa and 120 zł to Kuba for 2026", () => {
    const result = settle(24_000, rows([EWA, 2026, 12_000], [KUBA, 2026, 12_000]));
    const { allocations, events } = unwrap(result);

    expect(allocations).toEqual([
      {
        transferId: TRANSFER,
        memberId: EWA,
        duesYear: 2026,
        amount: 12_000,
        currency: PLN,
        rate: 12_000,
      },
      {
        transferId: TRANSFER,
        memberId: KUBA,
        duesYear: 2026,
        amount: 12_000,
        currency: PLN,
        rate: 12_000,
      },
    ]);
    expect(events).toEqual([
      { type: "TransferSettled", transferId: TRANSFER, memberIds: [EWA, KUBA] },
    ]);

    for (const id of [EWA, KUBA]) {
      const before = DEMO_MEMBERS.get(id)!;
      const ledger = unwrap(
        duesLedger(
          { ...before, allocations: allocations.filter((a) => a.memberId === id) },
          RATE_120,
        ),
      );
      expect(ledger.paidThrough).toBe("2026-12-31");
    }
  });

  it("covers a skipped 2026 with a January 2027 Transfer (R04)", () => {
    const members = membersOf(member(OLA, "2025-01-01", [saved(OLA, 2025, 12_000)]));
    expect(settle(12_000, rows([OLA, 2026, 12_000]), { members }).ok).toBe(true);
  });

  it("completes a year with a second 60 zł from another Transfer (R06)", () => {
    const members = membersOf(member(EWA, "2026-01-01", [saved(EWA, 2026, 6_000)]));
    expect(settle(6_000, rows([EWA, 2026, 6_000]), { members }).ok).toBe(true);
  });

  it("retries an over-cap proposal after spreading it across dues years (R09)", () => {
    const ewa = member(EWA, "2026-01-01");
    const members = membersOf(ewa);
    const ledger = unwrap(duesLedger(ewa, RATE_120));
    const original = rows([EWA, 2026, 24_000]);

    expect(settle(24_000, original, { members })).toEqual({
      ok: false,
      error: [{ code: "settlement.exceeds_due", row: 0 }],
    });

    const spread = spreadExcess(
      ledger,
      [],
      { year: year(2026), amount: money(24_000) },
      year(2036),
    );
    const proposed = spread.rows.map(({ year: duesYear, amount }) => ({
      memberId: EWA,
      duesYear,
      amount,
    }));
    const retry = settle(24_000, proposed, { members });
    const { allocations } = unwrap(retry);

    expect(settle(24_000, proposed, { members })).toEqual(retry);
    expect(ewa.allocations).toEqual([]);
    expect(unwrap(duesLedger({ ...ewa, allocations }, RATE_120)).paidThrough).toBe("2027-12-31");
  });

  it("gives each Allocation its year's Rate when a higher Rate starts in 2028", () => {
    const schedule = rates(["2025-01-01", 12_000], ["2028-01-01", 15_000]);
    const { allocations } = unwrap(
      settle(27_000, rows([EWA, 2027, 12_000], [EWA, 2028, 15_000]), { rates: schedule }),
    );
    expect(allocations.map((a) => [a.duesYear, a.rate])).toEqual([
      [2027, 12_000],
      [2028, 15_000],
    ]);
  });

  it("names each Member once in the event, in the order of their first row", () => {
    const { events } = unwrap(
      settle(36_000, rows([KUBA, 2026, 12_000], [EWA, 2026, 12_000], [KUBA, 2027, 12_000])),
    );
    expect(events[0]?.memberIds).toEqual([KUBA, EWA]);
  });

  it("accepts a row in the last allocatable year", () => {
    expect(settle(12_000, rows([EWA, 2036, 12_000]), { lastYear: 2036 }).ok).toBe(true);
  });
});

describe("settleTransfer: refusals", () => {
  it.each<[string, number, [MemberId, number, number][], unknown[]]>([
    ["no rows (R03)", 24_000, [], [{ code: "settlement.empty", row: null }]],
    [
      "rows that leave part of the Transfer (R03)",
      24_000,
      [[EWA, 2026, 12_000]],
      [{ code: "settlement.sum_mismatch", row: null }],
    ],
    [
      "rows above the Transfer's amount (R03)",
      12_000,
      [
        [EWA, 2026, 12_000],
        [KUBA, 2026, 12_000],
      ],
      [{ code: "settlement.sum_mismatch", row: null }],
    ],
    [
      "a zero amount (P07)",
      12_000,
      [
        [EWA, 2026, 12_000],
        [KUBA, 2026, 0],
      ],
      [{ code: "settlement.amount_not_positive", row: 1 }],
    ],
    [
      "a negative amount",
      12_000,
      [
        [EWA, 2026, 13_000],
        [KUBA, 2026, -1_000],
      ],
      [
        { code: "settlement.exceeds_due", row: 0 },
        { code: "settlement.amount_not_positive", row: 1 },
      ],
    ],
    [
      "the same Member and year twice (P07)",
      12_000,
      [
        [EWA, 2026, 6_000],
        [EWA, 2026, 6_000],
      ],
      [{ code: "settlement.duplicate_year", row: 1 }],
    ],
    [
      "the same year twice above what is due",
      24_000,
      [
        [EWA, 2026, 12_000],
        [EWA, 2026, 12_000],
      ],
      [
        { code: "settlement.duplicate_year", row: 1 },
        { code: "settlement.exceeds_due", row: 1 },
      ],
    ],
    [
      "a year before the Member's start year",
      12_000,
      [[EWA, 2025, 12_000]],
      [{ code: "settlement.year_before_start", row: 0 }],
    ],
    [
      "a year after the last allocatable year (P10)",
      12_000,
      [[EWA, 2037, 12_000]],
      [{ code: "settlement.year_out_of_range", row: 0 }],
    ],
    [
      "130 zł for a year that owes 120 zł (R09)",
      13_000,
      [[EWA, 2026, 13_000]],
      [{ code: "settlement.exceeds_due", row: 0 }],
    ],
    [
      "an unknown Member",
      12_000,
      [[memberId("nobody"), 2026, 12_000]],
      [{ code: "settlement.member_not_found", row: 0 }],
    ],
    [
      "another Organization's Member, answered like a missing one (ADR-0002)",
      24_000,
      [
        [EWA, 2026, 12_000],
        [BARTEK_OF_B, 2026, 12_000],
      ],
      [{ code: "settlement.member_not_found", row: 1 }],
    ],
    [
      "every failed rule at once, without the sum",
      50_000,
      [
        [EWA, 2025, 12_000],
        [KUBA, 2026, 0],
        [memberId("nobody"), 2026, 12_000],
        [OLA, 2025, 13_000],
      ],
      [
        { code: "settlement.year_before_start", row: 0 },
        { code: "settlement.amount_not_positive", row: 1 },
        { code: "settlement.member_not_found", row: 2 },
        { code: "settlement.exceeds_due", row: 3 },
      ],
    ],
  ])("refuses %s", (_case, amount, proposed, issues) => {
    expect(settle(amount, rows(...proposed))).toEqual({ ok: false, error: issues });
  });

  it("refuses a row above what is left after the Member's saved Allocations (R09)", () => {
    const members = membersOf(member(EWA, "2026-01-01", [saved(EWA, 2026, 6_000)]));
    expect(settle(12_000, rows([EWA, 2026, 12_000]), { members })).toEqual({
      ok: false,
      error: [{ code: "settlement.exceeds_due", row: 0 }],
    });
  });

  it("refuses a year already fully paid", () => {
    const members = membersOf(member(EWA, "2026-01-01", [saved(EWA, 2026, 12_000)]));
    expect(settle(1, rows([EWA, 2026, 1]), { members })).toEqual({
      ok: false,
      error: [{ code: "settlement.exceeds_due", row: 0 }],
    });
  });

  it("refuses duplicate rows whose combined amount exceeds the Money range", () => {
    const maximum = Number.MAX_SAFE_INTEGER;
    const schedule = rates(["2025-01-01", maximum]);

    expect(
      settle(maximum, rows([EWA, 2026, maximum], [EWA, 2026, 1]), { rates: schedule }),
    ).toEqual({
      ok: false,
      error: [
        { code: "settlement.duplicate_year", row: 1 },
        { code: "settlement.exceeds_due", row: 1 },
      ],
    });
  });

  it("reports a sum mismatch when valid rows together exceed the Money range", () => {
    const maximum = Number.MAX_SAFE_INTEGER;
    const schedule = rates(["2025-01-01", maximum]);

    expect(
      settle(maximum, rows([EWA, 2026, maximum], [KUBA, 2026, 1]), { rates: schedule }),
    ).toEqual({
      ok: false,
      error: [{ code: "settlement.sum_mismatch", row: null }],
    });
  });

  it("refuses a currency mismatch without comparing the row to the Rate (ADR-0004)", () => {
    expect(settle(13_000, rows([EWA, 2026, 13_000]), { currency: EUR })).toEqual({
      ok: false,
      error: [{ code: "settlement.currency_mismatch", row: null }],
    });
  });

  it("refuses rows of a Member whose saved Allocations are in another currency", () => {
    const euro: Allocation = { ...saved(EWA, 2026, 6_000), currency: EUR };
    const members = membersOf(member(EWA, "2026-01-01", [euro]), member(KUBA, "2026-01-01"));
    expect(
      settle(24_000, rows([EWA, 2026, 6_000], [KUBA, 2026, 12_000], [EWA, 2027, 6_000]), {
        members,
      }),
    ).toEqual({
      ok: false,
      error: [
        { code: "settlement.currency_mismatch", row: 0 },
        { code: "settlement.currency_mismatch", row: 2 },
      ],
    });
  });

  it("refuses a Member of the Transfer's Organization when the Transfer is another's", () => {
    const result = settleTransfer({
      transfer: { id: TRANSFER, organizationId: ORG_B, amount: money(12_000), currency: PLN },
      proposed: rows([EWA, 2026, 12_000]),
      members: DEMO_MEMBERS,
      rates: RATE_120,
      lastYear: year(2036),
    });
    expect(result).toEqual({
      ok: false,
      error: [{ code: "settlement.member_not_found", row: 0 }],
    });
  });
});
