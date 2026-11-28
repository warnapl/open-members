// Members-list spec, section 2: the shared dues loader reads the caller's Organization's
// Rates and only the listed Members' Allocations, from the caller's transaction. Its callers'
// results are covered by member-card.int.test.ts and list-members.int.test.ts.
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { calendarDateFromIso, duesYearFromNumber, type CalendarDate } from "@open-members/core";
import { loadMemberDues } from "@/features/dues/queries";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { buildAllocation } from "./builders/allocations";
import { buildDuesRate } from "./builders/dues-rates";
import {
  buildConfiguredOrganization,
  buildMemberProfile,
  buildOrganization,
} from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";

let ctxA: OrgContext;
let orgB: string;

beforeEach(async () => {
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, organizations",
  );
  // A: 120 zł from 2026-01-01 (the builders' default). B: 99 zł from 2020 and 200 zł from
  // 2026, so a schedule that read B's rows would give another Rate for 2026 or 2020.
  const orgA = await buildConfiguredOrganization();
  orgB = (await buildOrganization({ duesRate: { validFrom: "2020-01-01", amountMinor: 9_900 } }))
    .id;
  await buildDuesRate(orgB, { validFrom: "2026-01-01", amountMinor: 20_000 });
  // The loader reads only the Organization from the context.
  ctxA = {
    organizationId: orgA.id,
    userId: "test-user",
    memberId: randomUUID(),
    roles: ["member", "operator"],
  };
});

afterAll(async () => {
  await db.$disconnect();
});

function date(iso: string): CalendarDate {
  const result = calendarDateFromIso(iso);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

function year(value: number) {
  const result = duesYearFromNumber(value);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

/** Allocates `amountMinor` of a new Transfer of the profile's Organization to `duesYear`. */
async function allocate(
  profile: { organizationId: string; id: string },
  duesYear: number,
  amountMinor = 12_000,
) {
  const transfer = await buildTransfer(profile.organizationId, { amountMinor });
  await buildAllocation(profile.organizationId, {
    transferId: transfer.id,
    memberId: profile.id,
    duesYear,
    amountMinor,
  });
  return transfer;
}

function load(members: { id: string; duesStartDate?: CalendarDate }[]) {
  return db.$transaction((tx) =>
    loadMemberDues(
      ctxA,
      tx,
      members.map(({ id, duesStartDate }) => ({
        id,
        duesStartDate: duesStartDate ?? date("2026-01-01"),
      })),
    ),
  );
}

describe("loadMemberDues", () => {
  it("builds the schedule from the caller's Organization's Rate rows only", async () => {
    const { rates } = await load([]);

    expect(rates.currency).toBe("PLN");
    expect(rates.rateFor(year(2026))).toBe(12_000);
    // B's 2020 step would apply here; A's only step is the earliest, so it applies.
    expect(rates.rateFor(year(2021))).toBe(12_000);
  });

  it("groups each listed Member's Allocations under their id, with the given start date", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId);
    const jan = await buildMemberProfile(ctxA.organizationId);
    const ewaFirst = await allocate(ewa, 2026);
    const ewaSecond = await allocate(ewa, 2027, 6_000);
    const janOnly = await allocate(jan, 2026, 3_000);

    const { dues } = await load([
      { id: ewa.id, duesStartDate: date("2025-06-01") },
      { id: jan.id },
    ]);

    expect([...dues.keys()]).toEqual([ewa.id, jan.id]);
    expect(dues.get(ewa.id)).toEqual({
      memberId: ewa.id,
      organizationId: ctxA.organizationId,
      duesStartDate: "2025-06-01",
      allocations: expect.arrayContaining([
        {
          transferId: ewaFirst.id,
          memberId: ewa.id,
          duesYear: 2026,
          amount: 12_000,
          currency: "PLN",
          rate: 12_000,
        },
        {
          transferId: ewaSecond.id,
          memberId: ewa.id,
          duesYear: 2027,
          amount: 6_000,
          currency: "PLN",
          rate: 12_000,
        },
      ]),
    });
    expect(dues.get(ewa.id)?.allocations).toHaveLength(2);
    expect(dues.get(jan.id)?.allocations).toEqual([
      {
        transferId: janOnly.id,
        memberId: jan.id,
        duesYear: 2026,
        amount: 3_000,
        currency: "PLN",
        rate: 12_000,
      },
    ]);
  });

  it("gives a listed Member without Allocations an empty list", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId);

    const { dues } = await load([{ id: ewa.id }]);

    expect(dues.get(ewa.id)?.allocations).toEqual([]);
  });

  it("never returns an unlisted Member's Allocations", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId);
    const unlisted = await buildMemberProfile(ctxA.organizationId);
    await allocate(unlisted, 2026);

    const { dues } = await load([{ id: ewa.id }]);

    expect([...dues.keys()]).toEqual([ewa.id]);
    expect(dues.get(ewa.id)?.allocations).toEqual([]);
  });

  it("never returns another Organization's Allocations, even for its profile id", async () => {
    const foreign = await buildMemberProfile(orgB);
    await allocate(foreign, 2026, 20_000);

    const { dues } = await load([{ id: foreign.id }]);

    expect(dues.get(foreign.id)?.allocations).toEqual([]);
  });

  it("throws the rates code only when the Organization has no Rate", async () => {
    await db.duesRate.deleteMany({ where: { organizationId: ctxA.organizationId } });

    await expect(load([])).rejects.toThrow(/^rates\.empty$/);
  });
});
