// The demo club's data (demo self-host spec, Data Model; E5): the roster, and the history
// replayed through the core as the seed replays it, so a broken `demo-data.ts` fails
// `npm test` before anyone seeds.
import {
  calendarDateFromIso,
  currencyFromCode,
  duesLedger,
  memberId,
  moneyFromMinorUnits,
  organizationId,
  rateSchedule,
  summarizeDues,
  type Allocation,
  type CalendarDate,
  type CurrencyCode,
  type RateSchedule,
} from "@open-members/core";
import { describe, expect, it } from "vitest";
import { DEMO_HISTORY, DEMO_MEMBERS, DEMO_PROFILES, DEMO_ROSTER } from "./demo-data";
import {
  DEMO_DUES_RATE,
  seedSummary,
  settleDemoHistory,
  SeedInvalidHistoryError,
} from "./demo-seed";

const ORGANIZATION = "org-demo";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
}

const PLN: CurrencyCode = unwrap(currencyFromCode("PLN"));
const RATES: RateSchedule = unwrap(
  rateSchedule([
    {
      validFrom: unwrap(calendarDateFromIso(DEMO_DUES_RATE.validFrom)),
      rate: unwrap(moneyFromMinorUnits(Number(DEMO_DUES_RATE.amountMinor))),
      currency: PLN,
    },
  ]),
);

function members(): Map<number, { id: string; duesStartDate: CalendarDate }> {
  return new Map(
    DEMO_ROSTER.map((profile) => [
      profile.membershipNumber,
      {
        id: `member-${profile.membershipNumber}`,
        duesStartDate: unwrap(calendarDateFromIso(profile.duesStartDate)),
      },
    ]),
  );
}

function replay(history = DEMO_HISTORY) {
  let next = 0;
  return settleDemoHistory({
    history,
    organizationId: ORGANIZATION,
    currency: PLN,
    rates: RATES,
    members: members(),
    newId: () => `transfer-${++next}`,
  });
}

/** The members list's „Opłacone” and „Częściowo” values for one Member after the history. */
function summaryOf(membershipNumber: number, allocations: readonly Allocation[]) {
  const profile = DEMO_ROSTER.find((entry) => entry.membershipNumber === membershipNumber);
  if (!profile) throw new Error(`No #${membershipNumber}`);
  const dues = {
    memberId: memberId(`member-${membershipNumber}`),
    organizationId: organizationId(ORGANIZATION),
    duesStartDate: unwrap(calendarDateFromIso(profile.duesStartDate)),
    allocations: allocations.filter(
      (allocation) => allocation.memberId === `member-${membershipNumber}`,
    ),
  };
  const summary = unwrap(summarizeDues(dues, RATES));
  return {
    paid: summary.paid.map(({ from, to }) => (from === to ? `${from}` : `${from}–${to}`)),
    partial: summary.partial.map(({ year, due }) => [year, due]),
    paidThrough: unwrap(duesLedger(dues, RATES)).paidThrough,
  };
}

describe("the roster", () => {
  it("has 64 Members numbered #1–#64, each once", () => {
    expect(DEMO_ROSTER.map((profile) => profile.membershipNumber)).toEqual(
      Array.from({ length: 64 }, (_, index) => index + 1),
    );
    expect(DEMO_PROFILES).toHaveLength(62);
  });

  it("keeps Ewa (#1) and Kuba (#2) as the earlier seed created them", () => {
    expect(DEMO_MEMBERS).toEqual([
      {
        email: "ewa@kaczuszki.club",
        firstName: "Ewa",
        lastName: "Nowak",
        membershipNumber: 1,
        duesStartDate: "2026-01-10",
      },
      {
        email: "kuba@kaczuszki.club",
        firstName: "Kuba",
        lastName: "Wiśniewski",
        membershipNumber: 2,
        duesStartDate: "2026-02-01",
      },
    ]);
  });

  it("names nobody twice and starts everyone from 2021 to 2026", () => {
    const names = DEMO_ROSTER.map((profile) => `${profile.lastName} ${profile.firstName}`);
    expect(new Set(names).size).toBe(64);
    // The settle picker test checks that Ola, the Operator who is not a Member, is not listed.
    expect(names).not.toContain("Zając Ola");
    const years = new Set(DEMO_ROSTER.map((profile) => profile.duesStartDate.slice(0, 4)));
    expect([...years].sort()).toEqual(["2021", "2022", "2023", "2024", "2025", "2026"]);
  });
});

describe("the history", () => {
  it("settles every Transfer through the core, oldest first", () => {
    const settled = replay();

    expect(settled.transfers).toHaveLength(DEMO_HISTORY.length);
    expect(DEMO_HISTORY.length).toBeGreaterThanOrEqual(150);
    expect(settled.allocations.length).toBeGreaterThan(DEMO_HISTORY.length);
    const dates = DEMO_HISTORY.map((transfer) => transfer.transferDate);
    expect(dates).toEqual([...dates].sort());
    expect(dates[0]?.slice(0, 4)).toBe("2021");
    expect(dates.at(-1)?.slice(0, 4)).toBe("2026");
  });

  it("gives each Transfer a Sender in capitals, a title and rows that add up to it", () => {
    for (const transfer of DEMO_HISTORY) {
      expect(transfer.sender).toBe(transfer.sender.toLocaleUpperCase("pl-PL"));
      expect(transfer.title).toMatch(/^Składk[ai] /);
      const total = transfer.rows.reduce((sum, row) => sum + row.amountMinor, 0);
      expect(total).toBe(transfer.amountMinor);
    }
  });

  it("allocates nothing to Ewa or Kuba", () => {
    const rows = DEMO_HISTORY.flatMap((transfer) => transfer.rows);
    expect(rows.filter((row) => row.membershipNumber <= 2)).toEqual([]);
  });

  it("gives the anchors the members list values the guide names", () => {
    const { allocations } = replay();

    expect(summaryOf(1, allocations)).toEqual({ paid: [], partial: [], paidThrough: null });
    expect(summaryOf(3, allocations)).toMatchObject({ paid: ["2021–2025"], partial: [] });
    expect(summaryOf(4, allocations)).toMatchObject({
      paid: ["2023–2025"],
      partial: [[2026, 6_000]],
    });
    expect(summaryOf(5, allocations)).toMatchObject({ paid: ["2022–2023", "2025"], partial: [] });
    expect(summaryOf(6, allocations)).toMatchObject({ paid: ["2024–2025"] });
    expect(summaryOf(7, allocations)).toMatchObject({ paid: ["2024–2025"] });
    expect(summaryOf(8, allocations)).toMatchObject({ paid: ["2021–2026"], partial: [] });
  });

  it("pays #6 and #7 with one Transfer a year", () => {
    const couple = DEMO_HISTORY.filter((transfer) =>
      transfer.rows.some((row) => row.membershipNumber === 7),
    );
    expect(couple.map((transfer) => transfer.rows.map((row) => row.membershipNumber))).toEqual([
      [6, 7],
      [6, 7],
    ]);
  });

  it("mixes the groups of the Data Model", () => {
    const { allocations } = replay();
    const groups = new Map<string, number>();
    for (const { membershipNumber } of DEMO_ROSTER) {
      const { paid, partial } = summaryOf(membershipNumber, allocations);
      const group =
        partial.length > 0
          ? "partly paid 2026"
          : paid.length > 1
            ? "with a gap"
            : paid.length === 0
              ? "nothing paid"
              : `through ${paid[0]?.slice(-4)}`;
      groups.set(group, (groups.get(group) ?? 0) + 1);
    }

    // The 56 of #9–#64 plus the anchors #1–#8 (spec, Data Model).
    expect(Object.fromEntries(groups)).toEqual({
      "nothing paid": 2 + 2 + 7,
      "through 2024": 2,
      "through 2025": 24 + 3,
      "through 2026": 14 + 1,
      "through 2027": 2,
      "with a gap": 2 + 1,
      "partly paid 2026": 3 + 1,
    });
  });

  it("refuses a history the core would refuse, with the code only", () => {
    const twice = { ...DEMO_HISTORY[0]!, transferDate: "2026-12-01" };

    expect(() => replay([...DEMO_HISTORY, twice])).toThrow(
      new SeedInvalidHistoryError("settlement.exceeds_due"),
    );
    expect(() =>
      replay([
        {
          transferDate: "2026-01-20",
          amountMinor: 12_000,
          sender: "NIKT",
          title: "Składka 2026",
          rows: [{ membershipNumber: 99, duesYear: 2026, amountMinor: 12_000 }],
        },
      ]),
    ).toThrow("seed.invalid_history: settlement.member_not_found");
  });
});

describe("the seed's output", () => {
  it("counts people and Transfers and never names anyone", () => {
    expect(seedSummary({ created: 65, verified: 0, history: "created", transfers: 185 })).toEqual([
      "Demo seed: 65 created, 0 already present; history created (185 Transfers).",
    ]);
    expect(seedSummary({ created: 0, verified: 65, history: "skipped", transfers: 185 })).toEqual([
      "Demo seed: 0 created, 65 already present; history skipped: the register is not empty.",
    ]);
  });

  it("asks for a recreated database when a played demo predates the history", () => {
    expect(seedSummary({ created: 62, verified: 3, history: "skipped", transfers: 1 })).toEqual([
      "Demo seed: 62 created, 3 already present; history skipped: the register is not empty.",
      "A full demo needs a recreated database: recreate it, apply the migrations and run the seed again.",
    ]);
  });
});
