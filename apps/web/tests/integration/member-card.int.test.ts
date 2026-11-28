// Member card spec, PR 2, at the query boundary: the paid-through date from the core ledger
// (R06), a new Settlement on the next read, the Member, Organization and account filters,
// the four DTO fields (D08), a profile gone between the guard and the query (E1), and a
// configuration error that holds its code only (E2). The page's composition is covered by
// `member-card/surface.test.ts`, the E2E journey and the manual QA script.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getOwnCard } from "@/features/member-card/queries";
import { settleTransferAction } from "@/features/settlement/actions";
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

/** Allocates `amountMinor` of a new Transfer of the Member's Organization to `duesYear`. */
async function allocate(
  member: { organizationId: string; id: string },
  duesYear: number,
  amountMinor: number,
): Promise<void> {
  const transfer = await buildTransfer(member.organizationId, { amountMinor });
  await buildAllocation(member.organizationId, {
    transferId: transfer.id,
    memberId: member.id,
    duesYear,
    amountMinor,
  });
}

async function paidThroughOf(member: Member): Promise<string | null | undefined> {
  return (await getOwnCard(await signedInContext(member)))?.paidThrough;
}

describe("getOwnCard returns the card", () => {
  it("has exactly the number, first name, last name and paid-through date, no email (D08)", async () => {
    const ewa = await buildMember(orgA, {
      membershipNumber: 42,
      firstName: "Ewa",
      lastName: "Próbna",
    });

    const card = await getOwnCard(await signedInContext(ewa));

    expect(card).toEqual({
      membershipNumber: 42,
      firstName: "Ewa",
      lastName: "Próbna",
      paidThrough: null,
    });
    expect(Object.keys(card ?? {}).sort()).toEqual([
      "firstName",
      "lastName",
      "membershipNumber",
      "paidThrough",
    ]);
  });

  it("returns an Operator's own card on the same query", async () => {
    const ola = await buildMember(orgA, {
      role: "operator",
      firstName: "Ola",
      lastName: "Wiśniewska",
    });
    await allocate(ola.profile, 2026, 12_000);

    await expect(getOwnCard(await signedInContext(ola))).resolves.toEqual({
      membershipNumber: ola.profile.membershipNumber,
      firstName: "Ola",
      lastName: "Wiśniewska",
      paidThrough: "2026-12-31",
    });
  });
});

describe("the paid-through date follows the dues ledger (R06)", () => {
  it("is 31.12.2026 with 2026 fully paid and 2027 partly paid", async () => {
    const ewa = await buildMember(orgA, { duesStartDate: "2026-01-10" });
    await allocate(ewa.profile, 2026, 12_000);
    await allocate(ewa.profile, 2027, 6_000);

    await expect(paidThroughOf(ewa)).resolves.toBe("2026-12-31");
  });

  it("is null when no year is fully paid", async () => {
    const ewa = await buildMember(orgA, { duesStartDate: "2026-01-10" });
    await allocate(ewa.profile, 2026, 11_999);

    await expect(paidThroughOf(ewa)).resolves.toBeNull();
  });

  it("is null when the start year is partly paid and the following year fully paid", async () => {
    const ewa = await buildMember(orgA, { duesStartDate: "2026-01-10" });
    await allocate(ewa.profile, 2026, 6_000);
    await allocate(ewa.profile, 2027, 12_000);

    await expect(paidThroughOf(ewa)).resolves.toBeNull();
  });

  it("counts two Transfers that together complete one year", async () => {
    const ewa = await buildMember(orgA, { duesStartDate: "2026-01-10" });
    await allocate(ewa.profile, 2026, 5_000);
    await allocate(ewa.profile, 2026, 7_000);

    await expect(paidThroughOf(ewa)).resolves.toBe("2026-12-31");
  });

  it("shows a new Settlement on the next read: nothing is cached", async () => {
    const ewa = await buildMember(orgA, { duesStartDate: "2026-01-10" });
    await allocate(ewa.profile, 2026, 12_000);
    const ewaCtx = await signedInContext(ewa);
    await expect(getOwnCard(ewaCtx)).resolves.toMatchObject({ paidThrough: "2026-12-31" });

    const operator = await buildMember(orgA, { role: "operator" });
    await signInAs(operator.user.email, operator.password);
    const transfer = await buildTransfer(orgA, { transferDate: "2026-11-20", amountMinor: 12_000 });
    const settled = await settleTransferAction({
      transferId: transfer.id,
      version: "1",
      allocations: JSON.stringify([{ memberId: ewa.profile.id, duesYear: 2027, amount: "120" }]),
    }).catch((error: unknown) => error);
    // A saved Settlement redirects to the register.
    expect(String((settled as { digest?: unknown }).digest)).toContain(
      `/backoffice/transfers?settled=${transfer.id}`,
    );

    await expect(getOwnCard(ewaCtx)).resolves.toMatchObject({ paidThrough: "2027-12-31" });
  });
});

describe("getOwnCard never counts another Member's data", () => {
  it("ignores Allocations of another Member of A and of a same-numbered Member of B", async () => {
    // Ewa is deliberately not the first profile inserted, so a query that ignored its
    // filters and returned the first row would fail.
    const kuba = await buildMember(orgA, { membershipNumber: 7, duesStartDate: "2026-01-01" });
    const ewa = await buildMember(orgA, {
      membershipNumber: 8,
      firstName: "Ewa",
      duesStartDate: "2026-01-01",
    });
    const outsider = await buildMemberProfile(orgB, {
      membershipNumber: 8,
      firstName: "Obcy",
      duesStartDate: "2026-01-01",
    });
    await allocate(kuba.profile, 2026, 12_000);
    await allocate(outsider, 2026, 12_000);
    await allocate(outsider, 2027, 12_000);

    await expect(getOwnCard(await signedInContext(ewa))).resolves.toEqual({
      membershipNumber: 8,
      firstName: "Ewa",
      lastName: ewa.profile.lastName,
      paidThrough: null,
    });
    await expect(paidThroughOf(kuba)).resolves.toBe("2026-12-31");
  });

  it("returns null for another Organization's profile under this Organization's id", async () => {
    const outsider = await buildMember(orgB);

    await expect(
      getOwnCard({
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

    await expect(
      getOwnCard({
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

    await expect(getOwnCard(ctx)).resolves.toBeNull();
  });

  it("returns null after the profile is deleted", async () => {
    const member = await buildMember(orgA);
    const ctx = await signedInContext(member);
    await db.memberProfile.delete({ where: { id: member.profile.id } });

    await expect(getOwnCard(ctx)).resolves.toBeNull();
  });

  it("returns null after the profile is relinked to another account", async () => {
    const member = await buildMember(orgA);
    const ctx = await signedInContext(member);
    const other = await buildUser();
    await db.memberProfile.update({ where: { id: member.profile.id }, data: { userId: other.id } });

    await expect(getOwnCard(ctx)).resolves.toBeNull();
  });
});

describe("a configuration error (E2)", () => {
  it("throws the rates code only when the Organization has no Rate", async () => {
    const member = await buildMember(orgA);
    const ctx = await signedInContext(member);
    await db.duesRate.deleteMany({ where: { organizationId: orgA } });

    await expect(getOwnCard(ctx)).rejects.toThrow(/^rates\.empty$/);
  });

  it("throws a code only for an Allocation in another currency", async () => {
    const member = await buildMember(orgA);
    const transfer = await buildTransfer(orgA, { currency: "EUR" });
    await buildAllocation(orgA, {
      transferId: transfer.id,
      memberId: member.profile.id,
      currency: "EUR",
      amountMinor: 4_321,
    });

    const failure = await getOwnCard(await signedInContext(member)).catch(
      (error: unknown) => error,
    );
    // The app supports PLN only, so the stored code fails before the ledger compares them.
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe("currency.unsupported");
  });
});
