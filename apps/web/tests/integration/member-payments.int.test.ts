// Transfer history spec at the query boundary: the demo scene (each Member sees their own
// 120 zł), an asymmetric shared Transfer read as each Member with the exact DTO, an unsettled
// Transfer in no history, a Settlement and a #19 deletion on the next read (nothing cached),
// #15 AC4 stage 2, the register's order, the Member, Organization and account filters, and a
// profile gone between the guard and the query (E1). The page's composition is covered by
// `member-payments/surface.test.ts`, the E2E journey and the manual QA script.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getOwnPayments, type OwnPayment } from "@/features/member-payments/queries";
import { settleTransferAction } from "@/features/settlement/actions";
import { deleteTransferAction } from "@/features/transfers/actions";
import { db } from "@/server/db";
import { requireMember } from "@/server/guards";
import type { MemberContext } from "@/server/org-context";
import { buildAllocation } from "./builders/allocations";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOrganization,
} from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";
import { buildUser } from "./builders/users";
import { testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

type Member = Awaited<ReturnType<typeof buildMember>>;

let orgA: string;
let orgB: string;

beforeEach(async () => {
  testRequest.reset();
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, sessions, accounts, verifications, users, organizations",
  );
  // 120 zł from 2026-01-01 in both Organizations (the builders' default Rate).
  orgA = (await buildConfiguredOrganization()).id;
  orgB = (await buildOrganization()).id;
});

afterAll(async () => {
  await db.$disconnect();
});

async function signedInContext(member: Member): Promise<MemberContext> {
  await signInAs(member.user.email, member.password);
  return requireMember();
}

async function historyOf(member: Member): Promise<OwnPayment[] | null> {
  return getOwnPayments(await signedInContext(member));
}

/** Runs a redirecting action and returns where it redirected to. */
async function redirectOf(action: Promise<unknown>): Promise<string> {
  const outcome = await action.catch((error: unknown) => error);
  return String((outcome as { digest?: unknown }).digest);
}

/** Settles `transferId` through the real action, signed in as `operator`. */
async function settle(
  operator: Member,
  transferId: string,
  allocations: { memberId: string; duesYear: number; amount: string }[],
): Promise<void> {
  await signInAs(operator.user.email, operator.password);
  const redirect = await redirectOf(
    settleTransferAction({ transferId, version: "1", allocations: JSON.stringify(allocations) }),
  );
  // A saved Settlement redirects to the register.
  expect(redirect).toContain(`/backoffice/transfers?settled=${transferId}`);
}

describe("a shared Transfer (#18 AC1, demo scene)", () => {
  it("shows Ewa and Kuba each their own 120 zł of a 240 zł Transfer, with exactly four fields", async () => {
    const ewa = await buildMember(orgA, { firstName: "Ewa" });
    const kuba = await buildMember(orgA, { firstName: "Kuba" });
    const transfer = await buildTransfer(orgA, {
      transferDate: "2026-11-20",
      amountMinor: 24_000,
      sender: "ANNA PRZYKŁADOWA",
      title: "Składka Ewa i Kuba",
    });
    await buildAllocation(orgA, { transferId: transfer.id, memberId: ewa.profile.id });
    await buildAllocation(orgA, { transferId: transfer.id, memberId: kuba.profile.id });

    const own = { year: 2026, amount: 12_000 };
    const expected = [{ transferDate: "2026-11-20", currency: "PLN", total: 12_000, years: [own] }];
    const ewaHistory = await historyOf(ewa);
    expect(ewaHistory).toEqual(expected);
    expect(Object.keys(ewaHistory?.[0] ?? {}).sort()).toEqual([
      "currency",
      "total",
      "transferDate",
      "years",
    ]);
    await expect(historyOf(kuba)).resolves.toEqual(expected);
  });

  it("gives each Member of an asymmetric Transfer only their own Allocations", async () => {
    // 240 zł as 120 zł for Ewa's 2026 and 60 zł for her 2027, and 60 zł for Kuba's 2026:
    // a filter that returned the other Member's Allocations, or the Transfer's amount, fails.
    const ewa = await buildMember(orgA);
    const kuba = await buildMember(orgA);
    const transfer = await buildTransfer(orgA, { transferDate: "2026-11-20", amountMinor: 24_000 });
    for (const [memberId, duesYear, amountMinor] of [
      [ewa.profile.id, 2026, 12_000],
      [ewa.profile.id, 2027, 6_000],
      [kuba.profile.id, 2026, 6_000],
    ] as const) {
      await buildAllocation(orgA, { transferId: transfer.id, memberId, duesYear, amountMinor });
    }

    await expect(historyOf(ewa)).resolves.toEqual([
      {
        transferDate: "2026-11-20",
        currency: "PLN",
        total: 18_000,
        years: [
          { year: 2026, amount: 12_000 },
          { year: 2027, amount: 6_000 },
        ],
      },
    ]);
    await expect(historyOf(kuba)).resolves.toEqual([
      {
        transferDate: "2026-11-20",
        currency: "PLN",
        total: 6_000,
        years: [{ year: 2026, amount: 6_000 }],
      },
    ]);
  });

  it("shows an Operator their own history on the same query", async () => {
    const ola = await buildMember(orgA, { role: "operator" });
    const ewa = await buildMember(orgA);
    const shared = await buildTransfer(orgA, { transferDate: "2026-11-20", amountMinor: 24_000 });
    await buildAllocation(orgA, { transferId: shared.id, memberId: ola.profile.id });
    await buildAllocation(orgA, { transferId: shared.id, memberId: ewa.profile.id });
    const ewaOnly = await buildTransfer(orgA, { transferDate: "2026-11-21" });
    await buildAllocation(orgA, { transferId: ewaOnly.id, memberId: ewa.profile.id });

    await expect(historyOf(ola)).resolves.toEqual([
      {
        transferDate: "2026-11-20",
        currency: "PLN",
        total: 12_000,
        years: [{ year: 2026, amount: 12_000 }],
      },
    ]);
  });
});

describe("only settled Transfers are in the history", () => {
  it("leaves an unsettled Transfer out of every Member's history (#18 AC2)", async () => {
    const ewa = await buildMember(orgA);
    const kuba = await buildMember(orgA);
    await buildTransfer(orgA, { title: "Składka Ewa i Kuba" });

    await expect(historyOf(ewa)).resolves.toEqual([]);
    await expect(historyOf(kuba)).resolves.toEqual([]);
  });

  it("shows a saved Settlement on the next read, for each Member only their part (#18 AC3, #15 AC4 stage 2)", async () => {
    const ewa = await buildMember(orgA);
    const kuba = await buildMember(orgA);
    const operator = await buildMember(orgA, { role: "operator" });
    const transfer = await buildTransfer(orgA, { transferDate: "2026-11-20", amountMinor: 24_000 });
    const ewaCtx = await signedInContext(ewa);
    const kubaCtx = await signedInContext(kuba);

    // Before the Settlement: in no history.
    await expect(getOwnPayments(ewaCtx)).resolves.toEqual([]);
    await expect(getOwnPayments(kubaCtx)).resolves.toEqual([]);

    await settle(operator, transfer.id, [
      { memberId: ewa.profile.id, duesYear: 2026, amount: "120" },
      { memberId: kuba.profile.id, duesYear: 2026, amount: "120" },
    ]);

    // After it, with the contexts read before: nothing is cached.
    const own = [
      {
        transferDate: "2026-11-20",
        currency: "PLN",
        total: 12_000,
        years: [{ year: 2026, amount: 12_000 }],
      },
    ];
    await expect(getOwnPayments(ewaCtx)).resolves.toEqual(own);
    await expect(getOwnPayments(kubaCtx)).resolves.toEqual(own);
  });

  it("drops a settled Transfer on the next read once an Operator deletes it (#18 AC6)", async () => {
    const ewa = await buildMember(orgA);
    const operator = await buildMember(orgA, { role: "operator" });
    const kept = await buildTransfer(orgA, { transferDate: "2026-11-19" });
    await buildAllocation(orgA, { transferId: kept.id, memberId: ewa.profile.id });
    const deleted = await buildTransfer(orgA, { transferDate: "2026-11-20" });
    await buildAllocation(orgA, { transferId: deleted.id, memberId: ewa.profile.id });
    const ewaCtx = await signedInContext(ewa);
    await expect(getOwnPayments(ewaCtx)).resolves.toHaveLength(2);

    await signInAs(operator.user.email, operator.password);
    const redirect = await redirectOf(
      deleteTransferAction({ transferId: deleted.id, version: "1" }),
    );
    expect(redirect).toContain("/backoffice/transfers?");
    expect(await db.allocation.count({ where: { transferId: deleted.id } })).toBe(0);

    await expect(getOwnPayments(ewaCtx)).resolves.toEqual([
      {
        transferDate: "2026-11-19",
        currency: "PLN",
        total: 12_000,
        years: [{ year: 2026, amount: 12_000 }],
      },
    ]);
  });
});

describe("the rows (Q1, P2)", () => {
  it("shows one Transfer for two years as one row, years oldest first", async () => {
    const ola = await buildMember(orgA);
    const transfer = await buildTransfer(orgA, { transferDate: "2026-01-20", amountMinor: 18_000 });
    // The later year first, so an unsorted read fails.
    await buildAllocation(orgA, {
      transferId: transfer.id,
      memberId: ola.profile.id,
      duesYear: 2026,
      amountMinor: 6_000,
    });
    await buildAllocation(orgA, {
      transferId: transfer.id,
      memberId: ola.profile.id,
      duesYear: 2025,
      amountMinor: 12_000,
    });

    await expect(historyOf(ola)).resolves.toEqual([
      {
        transferDate: "2026-01-20",
        currency: "PLN",
        total: 18_000,
        years: [
          { year: 2025, amount: 12_000 },
          { year: 2026, amount: 6_000 },
        ],
      },
    ]);
  });

  it("lists Transfers in the register's order: date, then entry time, then id, newest first (E4)", async () => {
    const ewa = await buildMember(orgA);
    const createdAt = new Date("2026-11-20T10:00:00Z");
    const rows: [string, Date, number][] = [
      ["2026-10-01", createdAt, 1_000],
      ["2026-11-20", new Date("2026-11-20T09:00:00Z"), 2_000],
      ["2026-11-20", createdAt, 3_000],
      ["2026-11-20", createdAt, 4_000],
      ["2026-12-01", new Date("2026-01-01T00:00:00Z"), 5_000],
    ];
    const tied: { id: string; amountMinor: number }[] = [];
    for (const [transferDate, created, amountMinor] of rows) {
      const transfer = await buildTransfer(orgA, { transferDate, createdAt: created });
      if (amountMinor === 3_000 || amountMinor === 4_000)
        tied.push({ id: transfer.id, amountMinor });
      await buildAllocation(orgA, {
        transferId: transfer.id,
        memberId: ewa.profile.id,
        amountMinor,
      });
    }
    // The two Transfers with the same date and entry time: the higher id first.
    const tieOrder = tied
      .toSorted((a, b) => (a.id < b.id ? 1 : -1))
      .map((transfer) => transfer.amountMinor);

    const history = await historyOf(ewa);

    expect(history?.map((row) => row.total)).toEqual([5_000, ...tieOrder, 2_000, 1_000]);
  });
});

describe("getOwnPayments never returns another Member's data (#18 AC4)", () => {
  it("ignores Allocations of another Member of A and of a same-numbered Member of B", async () => {
    // Ewa is deliberately not the first profile inserted, so a query that ignored its
    // filters and returned the first rows would fail.
    const kuba = await buildMember(orgA, { membershipNumber: 7 });
    const ewa = await buildMember(orgA, { membershipNumber: 8 });
    const outsider = await buildMemberProfile(orgB, { membershipNumber: 8 });
    const kubaTransfer = await buildTransfer(orgA, { transferDate: "2026-11-01" });
    await buildAllocation(orgA, { transferId: kubaTransfer.id, memberId: kuba.profile.id });
    const outsiderTransfer = await buildTransfer(orgB, { transferDate: "2026-11-02" });
    await buildAllocation(orgB, { transferId: outsiderTransfer.id, memberId: outsider.id });
    const ewaTransfer = await buildTransfer(orgA, { transferDate: "2026-11-03" });
    await buildAllocation(orgA, {
      transferId: ewaTransfer.id,
      memberId: ewa.profile.id,
      amountMinor: 4_200,
    });

    await expect(historyOf(ewa)).resolves.toEqual([
      {
        transferDate: "2026-11-03",
        currency: "PLN",
        total: 4_200,
        years: [{ year: 2026, amount: 4_200 }],
      },
    ]);
  });

  it("returns null for another Organization's profile under this Organization's id", async () => {
    const outsider = await buildMember(orgB);
    const transfer = await buildTransfer(orgB);
    await buildAllocation(orgB, { transferId: transfer.id, memberId: outsider.profile.id });

    await expect(
      getOwnPayments({
        organizationId: orgA,
        memberId: outsider.profile.id,
        userId: outsider.user.id,
        roles: ["member"],
      }),
    ).resolves.toBeNull();
  });

  it("returns null when the context's account does not own its profile", async () => {
    const kuba = await buildMember(orgA);
    const ewa = await buildMember(orgA);
    const transfer = await buildTransfer(orgA);
    await buildAllocation(orgA, { transferId: transfer.id, memberId: kuba.profile.id });

    await expect(
      getOwnPayments({
        organizationId: orgA,
        memberId: kuba.profile.id,
        userId: ewa.user.id,
        roles: ["member"],
      }),
    ).resolves.toBeNull();
  });
});

describe("profile changed between the guard and the query (E1)", () => {
  it("returns null after the profile is unlinked from the account", async () => {
    const member = await buildMember(orgA);
    const ctx = await signedInContext(member);
    await db.memberProfile.update({ where: { id: member.profile.id }, data: { userId: null } });

    await expect(getOwnPayments(ctx)).resolves.toBeNull();
  });

  it("returns null after the profile is relinked to another account", async () => {
    const member = await buildMember(orgA);
    const ctx = await signedInContext(member);
    const other = await buildUser();
    await db.memberProfile.update({ where: { id: member.profile.id }, data: { userId: other.id } });

    await expect(getOwnPayments(ctx)).resolves.toBeNull();
  });
});

describe("a data error (E7)", () => {
  it("throws a code only for an Allocation in a currency the app does not support", async () => {
    const member = await buildMember(orgA);
    const transfer = await buildTransfer(orgA, { currency: "EUR", amountMinor: 4_321 });
    await buildAllocation(orgA, {
      transferId: transfer.id,
      memberId: member.profile.id,
      currency: "EUR",
      amountMinor: 4_321,
    });

    const failure = await historyOf(member).catch((error: unknown) => error);
    // The app supports PLN only, so the stored code fails before anything is shown.
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe("currency.unsupported");
  });
});
