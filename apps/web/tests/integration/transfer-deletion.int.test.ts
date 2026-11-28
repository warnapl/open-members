// Edit-transfer spec, section 3: `getTransferDeletion`, the deletion confirmation's before
// and after for each affected Member (Q2; Delta › settlement, The Operator sees what deleting
// a settled Transfer changes), and `getTransferForEdit`. Both are scoped to the caller's
// Organization; the authorization matrix covers who may read them.
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getTransferDeletion, getTransferForEdit } from "@/features/transfers/queries";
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

let ctx: OrgContext;
let orgB: string;

beforeEach(async () => {
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, organizations",
  );
  const org = await buildConfiguredOrganization();
  // B's Rate differs from A's, so reading B's Rates in place of A's changes every due.
  orgB = (await buildOrganization({ duesRate: { amountMinor: 99_000 } })).id;
  // The queries read only the Organization from the context.
  ctx = {
    organizationId: org.id,
    userId: "test-user",
    memberId: randomUUID(),
    roles: ["member", "operator"],
  };
});

afterAll(async () => {
  await db.$disconnect();
});

async function demoScene() {
  const ewa = await buildMemberProfile(ctx.organizationId, {
    firstName: "Ewa",
    lastName: "Nowak",
    membershipNumber: 1,
    duesStartDate: "2026-01-10",
  });
  const kuba = await buildMemberProfile(ctx.organizationId, {
    firstName: "Kuba",
    lastName: "Wiśniewski",
    membershipNumber: 2,
    duesStartDate: "2026-02-01",
  });
  const transfer = await buildTransfer(ctx.organizationId, {
    transferDate: "2026-11-20",
    amountMinor: 24_000,
    sender: "Ewa Nowak",
    title: "Składka 2026 Ewa i Kuba",
    version: 2,
  });
  // Kuba is created second but sorts second; Ewa's Allocation is inserted last.
  await buildAllocation(ctx.organizationId, { transferId: transfer.id, memberId: kuba.id });
  await buildAllocation(ctx.organizationId, { transferId: transfer.id, memberId: ewa.id });
  return { ewa, kuba, transfer };
}

/** Ola, who started in 2025, with 2025 paid in full by an earlier Transfer. */
async function ola() {
  await buildDuesRate(ctx.organizationId, { validFrom: "2025-01-01" });
  const member = await buildMemberProfile(ctx.organizationId, {
    firstName: "Ola",
    lastName: "Lis",
    membershipNumber: 3,
    duesStartDate: "2025-03-01",
  });
  const earlier = await buildTransfer(ctx.organizationId, { amountMinor: 18_000, version: 2 });
  await buildAllocation(ctx.organizationId, {
    transferId: earlier.id,
    memberId: member.id,
    duesYear: 2025,
  });
  await buildAllocation(ctx.organizationId, {
    transferId: earlier.id,
    memberId: member.id,
    duesYear: 2026,
    amountMinor: 6_000,
  });
  return member;
}

describe("getTransferDeletion", () => {
  it("lists the demo Transfer's Allocations and each Member's before and after (The demo Transfer)", async () => {
    const { transfer } = await demoScene();

    expect(await getTransferDeletion(ctx, transfer.id)).toEqual({
      transfer: {
        id: transfer.id,
        version: 2,
        transferDate: "2026-11-20",
        amountMinor: 24_000,
        currency: "PLN",
        sender: "Ewa Nowak",
        title: "Składka 2026 Ewa i Kuba",
        settled: true,
      },
      allocations: [
        { memberLabel: "Nowak Ewa (#0001)", duesYear: 2026, amountMinor: 12_000 },
        { memberLabel: "Wiśniewski Kuba (#0002)", duesYear: 2026, amountMinor: 12_000 },
      ],
      members: [
        {
          label: "Nowak Ewa (#0001)",
          paidThroughNow: "2026-12-31",
          paidThroughAfter: null,
          years: [{ year: 2026, dueBeforeMinor: 0, dueAfterMinor: 12_000 }],
        },
        {
          label: "Wiśniewski Kuba (#0002)",
          paidThroughNow: "2026-12-31",
          paidThroughAfter: null,
          years: [{ year: 2026, dueBeforeMinor: 0, dueAfterMinor: 12_000 }],
        },
      ],
    });
  });

  it("moves the paid-through date back one year for the second half of a year", async () => {
    const member = await ola();
    const deleted = await buildTransfer(ctx.organizationId, { amountMinor: 6_000, version: 2 });
    await buildAllocation(ctx.organizationId, {
      transferId: deleted.id,
      memberId: member.id,
      amountMinor: 6_000,
    });

    const deletion = await getTransferDeletion(ctx, deleted.id);

    expect(deletion?.members).toEqual([
      {
        label: "Lis Ola (#0003)",
        paidThroughNow: "2026-12-31",
        paidThroughAfter: "2025-12-31",
        years: [{ year: 2026, dueBeforeMinor: 0, dueAfterMinor: 6_000 }],
      },
    ]);
  });

  it("keeps the paid-through date for a year that stays partly paid", async () => {
    const member = await ola();
    const deleted = await buildTransfer(ctx.organizationId, { amountMinor: 3_000, version: 2 });
    await buildAllocation(ctx.organizationId, {
      transferId: deleted.id,
      memberId: member.id,
      amountMinor: 3_000,
    });

    const deletion = await getTransferDeletion(ctx, deleted.id);

    expect(deletion?.members).toEqual([
      {
        label: "Lis Ola (#0003)",
        paidThroughNow: "2025-12-31",
        paidThroughAfter: "2025-12-31",
        years: [{ year: 2026, dueBeforeMinor: 3_000, dueAfterMinor: 6_000 }],
      },
    ]);
  });

  it("reports a reopened year at its own Rate while a later year has another (A year's own Rate)", async () => {
    await buildDuesRate(ctx.organizationId, { validFrom: "2028-01-01", amountMinor: 15_000 });
    const { transfer } = await demoScene();

    const deletion = await getTransferDeletion(ctx, transfer.id);

    expect(deletion?.members.map((member) => member.years)).toEqual([
      [{ year: 2026, dueBeforeMinor: 0, dueAfterMinor: 12_000 }],
      [{ year: 2026, dueBeforeMinor: 0, dueAfterMinor: 12_000 }],
    ]);
  });

  it("lists one Member's several years oldest first, and moves a later paid year back with them (R06)", async () => {
    const member = await buildMemberProfile(ctx.organizationId, { duesStartDate: "2026-01-01" });
    const deleted = await buildTransfer(ctx.organizationId, { amountMinor: 24_000, version: 2 });
    const later = await buildTransfer(ctx.organizationId, { amountMinor: 12_000, version: 2 });
    await buildAllocation(ctx.organizationId, {
      transferId: deleted.id,
      memberId: member.id,
      duesYear: 2027,
    });
    await buildAllocation(ctx.organizationId, { transferId: deleted.id, memberId: member.id });
    await buildAllocation(ctx.organizationId, {
      transferId: later.id,
      memberId: member.id,
      duesYear: 2028,
    });

    const deletion = await getTransferDeletion(ctx, deleted.id);

    expect(deletion?.allocations.map((allocation) => allocation.duesYear)).toEqual([2026, 2027]);
    expect(deletion?.members).toEqual([
      expect.objectContaining({
        paidThroughNow: "2028-12-31",
        paidThroughAfter: null,
        years: [
          { year: 2026, dueBeforeMinor: 0, dueAfterMinor: 12_000 },
          { year: 2027, dueBeforeMinor: 0, dueAfterMinor: 12_000 },
        ],
      }),
    ]);
  });

  it("keeps an Allocation before the start year in the list, with no change in due (E11)", async () => {
    const member = await buildMemberProfile(ctx.organizationId, { duesStartDate: "2027-01-01" });
    const deleted = await buildTransfer(ctx.organizationId, { amountMinor: 12_000, version: 2 });
    await buildAllocation(ctx.organizationId, { transferId: deleted.id, memberId: member.id });

    const deletion = await getTransferDeletion(ctx, deleted.id);

    expect(deletion?.allocations).toHaveLength(1);
    expect(deletion?.members[0]?.years).toEqual([
      { year: 2026, dueBeforeMinor: 0, dueAfterMinor: 0 },
    ]);
  });

  it("reads an unsettled Transfer without Rates", async () => {
    await db.duesRate.deleteMany({ where: { organizationId: ctx.organizationId } });
    const transfer = await buildTransfer(ctx.organizationId);

    expect(await getTransferDeletion(ctx, transfer.id)).toMatchObject({
      transfer: { id: transfer.id, settled: false },
      allocations: [],
      members: [],
    });
  });

  it("throws for a settled Transfer of an Organization without a valid Rate row (E13)", async () => {
    const { transfer } = await demoScene();
    await db.duesRate.deleteMany({ where: { organizationId: ctx.organizationId } });

    await expect(getTransferDeletion(ctx, transfer.id)).rejects.toThrow(/^rates\./);
  });

  it.each([
    ["a Transfer of another Organization", "B"],
    ["an unknown id", "unknown"],
    ["a malformed id", "malformed"],
  ])("answers %s with null", async (_, kind) => {
    const ofB = await buildTransfer(orgB, { sender: "B-Obca", title: "B-Składka" });
    const id = kind === "B" ? ofB.id : kind === "unknown" ? randomUUID() : "not-a-uuid";

    expect(await getTransferDeletion(ctx, id)).toBeNull();
  });

  it("never reads another Organization's Members or Allocations", async () => {
    const { transfer } = await demoScene();
    // B's own Member, Allocations and Rate (99 000), which a query ignoring the Organization
    // would read: B's Rate would break A's schedule or change every amount due.
    const ofB = await buildTransfer(orgB, { title: "B-Składka", amountMinor: 99_000 });
    const memberOfB = await buildMemberProfile(orgB, { firstName: "B-Beata", lastName: "B-Obca" });
    await buildAllocation(orgB, {
      transferId: ofB.id,
      memberId: memberOfB.id,
      amountMinor: 99_000,
      rateMinor: 99_000,
    });

    const deletion = await getTransferDeletion(ctx, transfer.id);

    expect(JSON.stringify(deletion)).not.toMatch(/B-|99000/);
    expect(deletion?.allocations).toHaveLength(2);
    expect(deletion?.members).toHaveLength(2);
    for (const member of deletion?.members ?? []) {
      expect(member).toMatchObject({
        paidThroughNow: "2026-12-31",
        paidThroughAfter: null,
        years: [{ year: 2026, dueBeforeMinor: 0, dueAfterMinor: 12_000 }],
      });
    }
  });
});

describe("getTransferForEdit", () => {
  it("returns an unsettled Transfer of the Organization, its id lower-cased on the way in", async () => {
    const transfer = await buildTransfer(ctx.organizationId, {
      transferDate: "2026-11-20",
      amountMinor: 24_000,
      sender: "Ewa Nowak",
      title: "Skladka 2026",
      version: 3,
    });

    expect(await getTransferForEdit(ctx, transfer.id.toUpperCase())).toEqual({
      id: transfer.id,
      version: 3,
      transferDate: "2026-11-20",
      amountMinor: 24_000,
      currency: "PLN",
      sender: "Ewa Nowak",
      title: "Skladka 2026",
      settled: false,
    });
  });

  it("marks a Transfer with Allocations settled", async () => {
    const { transfer } = await demoScene();

    expect(await getTransferForEdit(ctx, transfer.id)).toMatchObject({ settled: true });
  });

  it.each([
    ["a Transfer of another Organization", "B"],
    ["an unknown id", "unknown"],
    ["a malformed id", "malformed"],
  ])("answers %s with null", async (_, kind) => {
    const ofB = await buildTransfer(orgB, { sender: "B-Obca", title: "B-Składka" });
    const id = kind === "B" ? ofB.id : kind === "unknown" ? randomUUID() : "not-a-uuid";

    expect(await getTransferForEdit(ctx, id)).toBeNull();
  });
});
