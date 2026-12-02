// Settle-transfer spec, section 3: what the settle screen reads. Every Member of A sorted,
// none of B, the sums and stored Rates per year, A's Rate rows only, the settled shape, and
// null for B's Transfer, and the suggestion (#87): read from A's Senders only, and never
// logged. The authorization matrix covers who may call it.
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSettleForm } from "@/features/settlement/queries";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { buildAllocation } from "./builders/allocations";
import { buildDuesRate } from "./builders/dues-rates";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOperator,
  buildOrganization,
} from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";

let ctxA: OrgContext;
let orgB: string;

beforeEach(async () => {
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, sessions, accounts, verifications, users, organizations",
  );
  const orgA = await buildConfiguredOrganization();
  orgB = (await buildOrganization({ duesRate: { validFrom: "2020-01-01", amountMinor: 999 } })).id;
  // getSettleForm reads only the Organization from the context.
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

describe("getSettleForm", () => {
  it("gives an unsettled Transfer with A's Rates, its last year and every Member of A, sorted", async () => {
    await buildDuesRate(ctxA.organizationId, { validFrom: "2028-01-01", amountMinor: 15_000 });
    const transfer = await buildTransfer(ctxA.organizationId, {
      transferDate: "2026-11-20",
      amountMinor: 24_000,
      sender: "Ewa Nowak",
      title: "Składka 2026 Ewa i Kuba",
    });
    // Polish order: Ł after L, Ś after S; equal names by membership number.
    const wisniewski = await buildMemberProfile(ctxA.organizationId, {
      firstName: "Kuba",
      lastName: "Wiśniewski",
      membershipNumber: 2,
    });
    const lukasik = await buildMemberProfile(ctxA.organizationId, {
      firstName: "Jan",
      lastName: "Łukasik",
      membershipNumber: 12,
    });
    const lis = await buildMemberProfile(ctxA.organizationId, {
      firstName: "Jan",
      lastName: "Lis",
      membershipNumber: 10_042,
    });
    const nowakEwa = await buildMember(ctxA.organizationId, {
      firstName: "Ewa",
      lastName: "Nowak",
      membershipNumber: 1,
      duesStartDate: "2026-01-10",
      email: "ewa-settle@example.test",
    });
    const nowakEwa2 = await buildMemberProfile(ctxA.organizationId, {
      firstName: "Ewa",
      lastName: "Nowak",
      membershipNumber: 7,
    });
    await buildMemberProfile(orgB, { firstName: "B-Obca", lastName: "Aaa", membershipNumber: 1 });
    // An Operator without a member profile is not a Member, so the picker never offers them
    // (operator-without-membership spec, D37).
    const roleOnly = await buildOperator(ctxA.organizationId, { name: "Ola Bez-Profilu" });

    const form = await getSettleForm(ctxA, transfer.id);

    expect(form).toEqual({
      kind: "unsettled",
      transfer: {
        id: transfer.id,
        version: 1,
        transferDate: "2026-11-20",
        amountMinor: 24_000,
        currency: "PLN",
        sender: "Ewa Nowak",
        title: "Składka 2026 Ewa i Kuba",
      },
      cursor: `2026-11-20~${transfer.createdAt.getTime()}~${transfer.id}`,
      queue: { unsettledTotal: 1, earlier: 0, previous: [], upcoming: [] },
      rates: [
        { validFrom: "2026-01-01", rate: 12_000, currency: "PLN" },
        { validFrom: "2028-01-01", rate: 15_000, currency: "PLN" },
      ],
      lastYear: 2036,
      members: [
        {
          id: lis.id,
          label: "Lis Jan (#10042)",
          duesStartDate: "2026-01-01",
          allocatedByYear: [],
        },
        {
          id: lukasik.id,
          label: "Łukasik Jan (#0012)",
          duesStartDate: "2026-01-01",
          allocatedByYear: [],
        },
        {
          id: nowakEwa.profile.id,
          label: "Nowak Ewa (#0001)",
          duesStartDate: "2026-01-10",
          allocatedByYear: [],
        },
        {
          id: nowakEwa2.id,
          label: "Nowak Ewa (#0007)",
          duesStartDate: "2026-01-01",
          allocatedByYear: [],
        },
        {
          id: wisniewski.id,
          label: "Wiśniewski Kuba (#0002)",
          duesStartDate: "2026-01-01",
          allocatedByYear: [],
        },
      ],
      // The Sender names two Members called Ewa Nowak: nothing is filled in (#87).
      suggestion: {
        outcome: "ambiguous",
        candidates: [
          { memberId: nowakEwa.profile.id, reasons: [{ code: "ambiguous" }] },
          { memberId: nowakEwa2.id, reasons: [{ code: "ambiguous" }] },
        ],
        fill: null,
      },
    });
    // Names, numbers, start dates and sums only: no email, account or other Organization.
    expect(JSON.stringify(form)).not.toMatch(/example\.test|B-Obca|"userId"|"email"/);
    expect(JSON.stringify(form)).not.toContain(roleOnly.user.id);
    expect(JSON.stringify(form)).not.toContain("Bez-Profilu");
  });

  it("sums each Member's Allocations per year over every Transfer, with the stored Rate", async () => {
    const member = await buildMemberProfile(ctxA.organizationId);
    const other = await buildMemberProfile(ctxA.organizationId);
    const first = await buildTransfer(ctxA.organizationId, { amountMinor: 12_000 });
    const second = await buildTransfer(ctxA.organizationId, { amountMinor: 18_000 });
    const target = await buildTransfer(ctxA.organizationId);
    await buildAllocation(ctxA.organizationId, {
      transferId: first.id,
      memberId: member.id,
      duesYear: 2026,
      amountMinor: 6_000,
    });
    await buildAllocation(ctxA.organizationId, {
      transferId: first.id,
      memberId: other.id,
      duesYear: 2026,
      amountMinor: 6_000,
    });
    await buildAllocation(ctxA.organizationId, {
      transferId: second.id,
      memberId: member.id,
      duesYear: 2026,
      amountMinor: 6_000,
    });
    await buildAllocation(ctxA.organizationId, {
      transferId: second.id,
      memberId: member.id,
      duesYear: 2027,
      amountMinor: 12_000,
      rateMinor: 15_000,
    });

    const form = await getSettleForm(ctxA, target.id);

    expect(form?.kind).toBe("unsettled");
    const members = form?.kind === "unsettled" ? form.members : [];
    expect(Object.fromEntries(members.map((m) => [m.id, m.allocatedByYear]))).toEqual({
      [member.id]: [
        [2026, 12_000, 12_000],
        [2027, 12_000, 15_000],
      ],
      [other.id]: [[2026, 6_000, 12_000]],
    });
  });

  it("ignores another Organization's Allocations to a Member with the same number", async () => {
    const member = await buildMemberProfile(ctxA.organizationId, { membershipNumber: 5 });
    const memberOfB = await buildMemberProfile(orgB, { membershipNumber: 5 });
    const transferOfB = await buildTransfer(orgB);
    await buildAllocation(orgB, { transferId: transferOfB.id, memberId: memberOfB.id });
    const target = await buildTransfer(ctxA.organizationId);

    const form = await getSettleForm(ctxA, target.id);

    expect(form).toMatchObject({
      kind: "unsettled",
      members: [{ id: member.id, allocatedByYear: [] }],
    });
  });

  it("gives a settled Transfer's Allocations, read only, sorted by Member and year (Q8)", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, {
      firstName: "Ewa",
      lastName: "Nowak",
      membershipNumber: 1,
    });
    const kuba = await buildMemberProfile(ctxA.organizationId, {
      firstName: "Kuba",
      lastName: "Wiśniewski",
      membershipNumber: 2,
    });
    const transfer = await buildTransfer(ctxA.organizationId, {
      transferDate: "2026-11-20",
      amountMinor: 36_000,
      version: 2,
    });
    for (const [memberId, duesYear] of [
      [kuba.id, 2026],
      [ewa.id, 2027],
      [ewa.id, 2026],
    ] as const) {
      await buildAllocation(ctxA.organizationId, { transferId: transfer.id, memberId, duesYear });
    }

    const form = await getSettleForm(ctxA, transfer.id);

    expect(form).toEqual({
      kind: "settled",
      transfer: expect.objectContaining({ id: transfer.id, version: 2, amountMinor: 36_000 }),
      cursor: expect.stringMatching(new RegExp(`~${transfer.id}$`)),
      allocations: [
        { memberLabel: "Nowak Ewa (#0001)", duesYear: 2026, amountMinor: 12_000 },
        { memberLabel: "Nowak Ewa (#0001)", duesYear: 2027, amountMinor: 12_000 },
        { memberLabel: "Wiśniewski Kuba (#0002)", duesYear: 2026, amountMinor: 12_000 },
      ],
    });
  });

  it.each([
    ["a Transfer of another Organization", "B"],
    ["an unknown id", "unknown"],
    ["a malformed id", "malformed"],
  ])("gives null for %s", async (_, kind) => {
    const ofB = await buildTransfer(orgB);
    const id = kind === "B" ? ofB.id : kind === "unknown" ? randomUUID() : "not-a-uuid";

    expect(await getSettleForm(ctxA, id)).toBeNull();
  });

  it("finds a Transfer by an upper-case id", async () => {
    const transfer = await buildTransfer(ctxA.organizationId);

    expect(await getSettleForm(ctxA, transfer.id.toUpperCase())).toMatchObject({
      transfer: { id: transfer.id },
    });
  });

  it("throws the rates code when the Organization has no Rate", async () => {
    await db.duesRate.deleteMany({ where: { organizationId: ctxA.organizationId } });
    const transfer = await buildTransfer(ctxA.organizationId);

    await expect(getSettleForm(ctxA, transfer.id)).rejects.toThrow("rates.empty");
  });

  it("gives a Transfer dated in 9995 a last year of 9999", async () => {
    const transfer = await buildTransfer(ctxA.organizationId, { transferDate: "9995-06-01" });

    expect(await getSettleForm(ctxA, transfer.id)).toMatchObject({ lastYear: 9999 });
  });
});

describe("getSettleForm's suggestion (#87)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** A Transfer from `sender` settled earlier to `memberId`, in `organizationId`. */
  async function settledFrom(organizationId: string, sender: string, memberId: string) {
    const transfer = await buildTransfer(organizationId, {
      transferDate: "2026-02-10",
      amountMinor: 12_000,
      sender,
      title: "Składka",
    });
    await buildAllocation(organizationId, { transferId: transfer.id, memberId });
  }

  it("fills in the Members the title names, with their reasons and offered rows", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, {
      firstName: "Ewa",
      lastName: "Nowak",
      membershipNumber: 1,
      duesStartDate: "2026-01-10",
    });
    const kuba = await buildMemberProfile(ctxA.organizationId, {
      firstName: "Kuba",
      lastName: "Wiśniewski",
      membershipNumber: 2,
    });
    const transfer = await buildTransfer(ctxA.organizationId, {
      amountMinor: 24_000,
      sender: "ANNA NOWAK",
      title: "Składka 2026 Ewa Nowak i Kuba Wiśniewski",
    });

    const form = await getSettleForm(ctxA, transfer.id);

    expect(form).toMatchObject({
      suggestion: {
        outcome: "filled",
        fill: [
          {
            memberId: ewa.id,
            reasons: [{ code: "name_in_title" }, { code: "surname_only", field: "sender" }],
            rows: [{ year: 2026, amountMinor: 12_000 }],
          },
          {
            memberId: kuba.id,
            reasons: [{ code: "name_in_title" }],
            rows: [{ year: 2026, amountMinor: 12_000 }],
          },
        ],
      },
    });
  });

  it("reads the Sender history of A only: B's Transfers from the same Sender never count", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, {
      firstName: "Ewa",
      lastName: "Nowak",
    });
    const memberOfB = await buildMemberProfile(orgB, { firstName: "B-Obca", lastName: "Aaa" });
    await settledFrom(orgB, "ZENON ZIĘBA", memberOfB.id);
    await settledFrom(orgB, "ZENON ZIĘBA", memberOfB.id);
    const transfer = await buildTransfer(ctxA.organizationId, {
      sender: "Zenon Zięba",
      title: "Składka",
    });

    expect(await getSettleForm(ctxA, transfer.id)).toMatchObject({
      suggestion: { outcome: "none", candidates: [], fill: null },
    });

    // With one of A's own, only that one counts, compared without case or diacritics. It
    // paid Ewa's 2026, so 2027 is offered. This is the assertion that catches a leak: the core
    // drops Members it does not know, so B's two Transfers read here would count as two
    // settled to nobody A knows, the history would disagree, and nothing would be filled in.
    await settledFrom(ctxA.organizationId, "ZENON ZIEBA", ewa.id);
    const form = await getSettleForm(ctxA, transfer.id);
    expect(form).toMatchObject({
      suggestion: {
        outcome: "filled",
        candidates: [{ memberId: ewa.id, reasons: [{ code: "sender_history", count: 1 }] }],
        fill: [{ memberId: ewa.id, rows: [{ year: 2027, amountMinor: 12_000 }] }],
      },
    });
    expect(JSON.stringify(form)).not.toContain(memberOfB.id);
    expect(JSON.stringify(form)).not.toContain("B-Obca");
  });

  it("sends no Sender history or Member names to the page, and logs nothing", async () => {
    const lukasz = await buildMemberProfile(ctxA.organizationId, {
      firstName: "Łukasz",
      lastName: "Michalski",
    });
    await settledFrom(ctxA.organizationId, "HISTORIA NADAWCY", lukasz.id);
    const transfer = await buildTransfer(ctxA.organizationId, {
      sender: "Historia Nadawcy",
      title: "Składka Ł. Michalski",
    });
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    );

    const form = await getSettleForm(ctxA, transfer.id);

    expect(form).toMatchObject({ suggestion: { outcome: "filled" } });
    for (const log of logs) expect(log).not.toHaveBeenCalled();
    if (form?.kind !== "unsettled") throw new Error("The Transfer is not open to settle.");
    // The page gets ids, reason codes and rows; the history's Sender is never in it.
    expect(JSON.stringify(form.suggestion)).not.toMatch(/HISTORIA|Michalski|Łukasz/);
    expect(JSON.stringify(form.members)).not.toMatch(/firstName|lastName/);
  });
});
