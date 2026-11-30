// Members-list spec, section 3: every Member of the Organization in the Q3 order, with the
// paid and partly paid years from the core summary (R06, D33, Q2), paged by 50 (Q1, P5),
// never another Organization's Members or Allocations, the exact DTO, and a Settlement shown
// on the next read. The authorization matrix covers who may call it.
import { randomUUID } from "node:crypto";
import { calendarDateFromIso } from "@open-members/core";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { listMembers, MEMBERS_PAGE_SIZE } from "@/features/members/queries";
import { memberYearWindow } from "@/features/members/year-window";
import { settleTransferAction } from "@/features/settlement/actions";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { buildAllocation } from "./builders/allocations";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOperator,
  buildOrganization,
} from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";
import { testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

let ctxA: OrgContext;
let orgB: string;

beforeEach(async () => {
  testRequest.reset();
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, sessions, accounts, verifications, users, organizations",
  );
  // 120 zł from 2026-01-01 in both Organizations (the builders' default Rate); the earliest
  // step also prices the years before it.
  const orgA = await buildConfiguredOrganization();
  orgB = (await buildOrganization()).id;
  // listMembers reads only the Organization from the context.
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

/** Allocates `amountMinor` of a new Transfer of the profile's Organization to `duesYear`. */
async function allocate(
  profile: { organizationId: string; id: string },
  duesYear: number,
  amountMinor = 12_000,
): Promise<void> {
  const transfer = await buildTransfer(profile.organizationId, { amountMinor });
  await buildAllocation(profile.organizationId, {
    transferId: transfer.id,
    memberId: profile.id,
    duesYear,
    amountMinor,
  });
}

async function payYears(profile: { organizationId: string; id: string }, ...years: number[]) {
  for (const year of years) await allocate(profile, year);
}

const nameOf = (row: { lastName: string; firstName: string }) => `${row.lastName} ${row.firstName}`;

describe("listMembers lists every Member", () => {
  it("gives an empty Organization page 1 of 1 with no rows", async () => {
    expect(await listMembers(ctxA, { page: 1 })).toEqual({
      rows: [],
      page: 1,
      pageCount: 1,
      total: 0,
      currency: "PLN",
    });
  });

  it("sorts by last name, then first name, then membership number (Q3)", async () => {
    await buildMemberProfile(ctxA.organizationId, {
      lastName: "Nowak",
      firstName: "Ewa",
      membershipNumber: 2,
    });
    await buildMemberProfile(ctxA.organizationId, {
      lastName: "Nowak",
      firstName: "Adam",
      membershipNumber: 5,
    });
    await buildMemberProfile(ctxA.organizationId, {
      lastName: "Nowak",
      firstName: "Adam",
      membershipNumber: 3,
    });
    await buildMemberProfile(ctxA.organizationId, {
      lastName: "Kowal",
      firstName: "Jan",
      membershipNumber: 1,
    });

    const { rows } = await listMembers(ctxA, { page: 1 });

    expect(rows.map((row) => [nameOf(row), row.membershipNumber])).toEqual([
      ["Kowal Jan", 1],
      ["Nowak Adam", 3],
      ["Nowak Adam", 5],
      ["Nowak Ewa", 2],
    ]);
  });

  it("pins the database's order of Polish letters (E8)", async () => {
    // Not asserted to be Polish alphabetical order: a change in collation shows here.
    for (const lastName of ["Żak", "Zając", "Śliwa", "Sowa", "Łukasik", "Lis", "Ćwik", "Cebula"]) {
      await buildMemberProfile(ctxA.organizationId, { lastName, firstName: "Test" });
    }

    const { rows } = await listMembers(ctxA, { page: 1 });

    expect(rows.map((row) => row.lastName)).toEqual([
      "Cebula",
      "Ćwik",
      "Lis",
      "Łukasik",
      "Śliwa",
      "Sowa",
      "Zając",
      "Żak",
    ]);
  });

  it("lists a Member without an account and an Operator like any other (P6)", async () => {
    await buildMember(ctxA.organizationId, { role: "operator", lastName: "Anioł" });
    await buildMemberProfile(ctxA.organizationId, { lastName: "Bez-Konta" });
    await buildMember(ctxA.organizationId, { role: "member", lastName: "Członek" });

    const { rows, total } = await listMembers(ctxA, { page: 1 });

    expect(rows.map((row) => row.lastName)).toEqual(["Anioł", "Bez-Konta", "Członek"]);
    expect(total).toBe(3);
  });

  it("gives an Operator without a member profile no row (operator-without-membership spec, D37)", async () => {
    await buildOperator(ctxA.organizationId, { name: "Ola Bez-Profilu" });
    await buildMember(ctxA.organizationId, { role: "member", lastName: "Członek" });

    const { rows, total } = await listMembers(ctxA, { page: 1 });

    expect(rows.map((row) => row.lastName)).toEqual(["Członek"]);
    expect(total).toBe(1);
    expect(JSON.stringify(rows)).not.toContain("Bez-Profilu");
  });

  it("gives each row exactly the DTO fields: no id, email, role or start date", async () => {
    const ewa = await buildMember(ctxA.organizationId, {
      membershipNumber: 42,
      firstName: "Ewa",
      lastName: "Próbna",
      duesStartDate: "2026-01-01",
    });
    await allocate({ organizationId: ctxA.organizationId, id: ewa.profile.id }, 2026);
    await allocate({ organizationId: ctxA.organizationId, id: ewa.profile.id }, 2027, 6_000);

    const { rows } = await listMembers(ctxA, { page: 1 });

    expect(rows).toEqual([
      {
        membershipNumber: 42,
        firstName: "Ewa",
        lastName: "Próbna",
        paidYears: [{ from: 2026, to: 2026 }],
        partialYears: [{ year: 2027, dueMinor: 6_000 }],
      },
    ]);
    expect(Object.keys(rows[0] ?? {}).sort()).toEqual([
      "firstName",
      "lastName",
      "membershipNumber",
      "paidYears",
      "partialYears",
    ]);
  });
});

describe("listMembers shows the years from the ledger (R06, D33, Q2)", () => {
  it("merges paid years, keeps a gap and shows a partial year apart", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, {
      lastName: "A-Ewa",
      duesStartDate: "2021-01-01",
    });
    await payYears(ewa, 2021, 2022, 2023, 2025);
    await allocate(ewa, 2026, 6_000);

    const [row] = (await listMembers(ctxA, { page: 1 })).rows;

    expect(row?.paidYears).toEqual([
      { from: 2021, to: 2023 },
      { from: 2025, to: 2025 },
    ]);
    expect(row?.partialYears).toEqual([{ year: 2026, dueMinor: 6_000 }]);
  });

  it("counts a year completed by Allocations from two Transfers as paid", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, { duesStartDate: "2026-01-01" });
    await allocate(ewa, 2026, 6_000);
    await allocate(ewa, 2026, 6_000);

    const [row] = (await listMembers(ctxA, { page: 1 })).rows;

    expect(row).toMatchObject({ paidYears: [{ from: 2026, to: 2026 }], partialYears: [] });
  });

  it("keeps historic and advance years together in the default compact summary", async () => {
    const member = await buildMemberProfile(ctxA.organizationId, { duesStartDate: "2010-01-01" });
    await payYears(member, 2010, 2011, 2034);
    await allocate(member, 2035, 1_234);

    const { rows } = await listMembers(ctxA, { page: 1 });

    expect(rows[0]).toMatchObject({
      paidYears: [
        { from: 2010, to: 2011 },
        { from: 2034, to: 2034 },
      ],
      partialYears: [{ year: 2035, dueMinor: 10_766 }],
    });
  });

  it("lists several partial years oldest first and a Member with nothing paid", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, {
      lastName: "A-Ewa",
      duesStartDate: "2025-01-01",
    });
    await allocate(ewa, 2026, 10_000);
    await allocate(ewa, 2025, 6_000);
    await buildMemberProfile(ctxA.organizationId, { lastName: "B-Jan" });

    const { rows } = await listMembers(ctxA, { page: 1 });

    expect(rows.map(({ paidYears, partialYears }) => ({ paidYears, partialYears }))).toEqual([
      {
        paidYears: [],
        partialYears: [
          { year: 2025, dueMinor: 6_000 },
          { year: 2026, dueMinor: 2_000 },
        ],
      },
      { paidYears: [], partialYears: [] },
    ]);
  });

  it("shows a Settlement on the next read: nothing is cached (E1)", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, { duesStartDate: "2026-01-01" });
    await allocate(ewa, 2026, 6_000);
    expect((await listMembers(ctxA, { page: 1 })).rows[0]).toMatchObject({
      paidYears: [],
      partialYears: [{ year: 2026, dueMinor: 6_000 }],
    });

    const operator = await buildMember(ctxA.organizationId, {
      role: "operator",
      lastName: "Wiśniewska",
    });
    await signInAs(operator.user.email, operator.password);
    const transfer = await buildTransfer(ctxA.organizationId, {
      transferDate: "2026-11-20",
      amountMinor: 6_000,
    });
    const settled = await settleTransferAction({
      transferId: transfer.id,
      version: "1",
      allocations: JSON.stringify([{ memberId: ewa.id, duesYear: 2026, amount: "60" }]),
    }).catch((error: unknown) => error);
    // A saved Settlement redirects to the register.
    expect(String((settled as { digest?: unknown }).digest)).toContain(
      `/backoffice/transfers?settled=${transfer.id}`,
    );

    expect((await listMembers(ctxA, { page: 1 })).rows[0]).toMatchObject({
      paidYears: [{ from: 2026, to: 2026 }],
      partialYears: [],
    });
  });
});

describe("listMembers never shows another Organization's data", () => {
  it("lists none of B's Members and never counts B's Allocations in A's rows", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, {
      membershipNumber: 7,
      firstName: "Ewa",
      duesStartDate: "2026-01-01",
    });
    await allocate(ewa, 2026, 6_000);
    // B's Member has the same number, sorts first and has Allocations for the same years:
    // counted in A, they would complete Ewa's 2026 and add 2027.
    const foreign = await buildMemberProfile(orgB, {
      membershipNumber: 7,
      lastName: "AAA",
      firstName: "B-Obca",
      duesStartDate: "2026-01-01",
    });
    await allocate(foreign, 2026, 6_000);
    await allocate(foreign, 2027);

    const result = await listMembers(ctxA, { page: 1 });

    expect(result.total).toBe(1);
    expect(result.rows).toEqual([
      {
        membershipNumber: 7,
        firstName: "Ewa",
        lastName: "Member",
        paidYears: [],
        partialYears: [{ year: 2026, dueMinor: 6_000 }],
      },
    ]);
  });
});

describe("listMembers pages by 50 (Q1, P5)", () => {
  it("puts the 51st Member in the sort order on page 2 and clamps a page too high", async () => {
    expect(MEMBERS_PAGE_SIZE).toBe(50);
    for (let index = 1; index <= 51; index++) {
      await buildMemberProfile(ctxA.organizationId, {
        lastName: `Członek ${String(index).padStart(2, "0")}`,
      });
    }

    const first = await listMembers(ctxA, { page: 1 });
    const second = await listMembers(ctxA, { page: 2 });
    const clamped = await listMembers(ctxA, { page: 99 });

    expect(first).toMatchObject({ page: 1, pageCount: 2, total: 51 });
    expect(first.rows).toHaveLength(50);
    expect(first.rows[0]?.lastName).toBe("Członek 01");
    expect(second).toMatchObject({ page: 2, pageCount: 2, total: 51 });
    expect(second.rows.map((row) => row.lastName)).toEqual(["Członek 51"]);
    expect(clamped).toEqual(second);
  });

  it("reads a page below 1 or not a whole number as page 1", async () => {
    await buildMemberProfile(ctxA.organizationId);

    expect(await listMembers(ctxA, { page: 0 })).toMatchObject({ page: 1 });
    expect(await listMembers(ctxA, { page: Number.NaN })).toMatchObject({ page: 1 });
  });
});

// Application-layout spec, „Members list: two views, one read model”: the „Lata” view
// classifies each year of a bounded window from the same ledger and snapshot.
const today = (() => {
  const result = calendarDateFromIso("2026-11-29");
  if (!result.ok) throw new Error(result.error);
  return result.value;
})();
const windowFrom = (year: string) => memberYearWindow(year, today);
const states = (cells: readonly { state: string; dueMinor?: number }[] | undefined) =>
  cells?.map((cell) => (cell.state === "partial" ? `partial ${cell.dueMinor}` : cell.state));

describe("listMembers in the matrix view", () => {
  it("shows a gap as unpaid and a year before the start as not applicable, even if allocated", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, { duesStartDate: "2022-01-01" });
    await payYears(ewa, 2021, 2022, 2023, 2025);

    const started = await listMembers(ctxA, { page: 1, window: windowFrom("2022") });
    const earlier = await listMembers(ctxA, { page: 1, window: windowFrom("2021") });

    expect(states(started.rows[0]?.cells)).toEqual(["paid", "paid", "unpaid", "paid"]);
    expect(states(earlier.rows[0]?.cells)).toEqual(["notApplicable", "paid", "paid", "unpaid"]);
  });

  it("marks a partial year with what is still due, an advance year paid and a later year future", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, { duesStartDate: "2026-01-01" });
    await allocate(ewa, 2026, 6_000);
    await payYears(ewa, 2027);

    const { rows } = await listMembers(ctxA, { page: 1, window: windowFrom("2026") });

    expect(states(rows[0]?.cells)).toEqual(["partial 6000", "paid", "future", "future"]);
  });

  it("returns only the number, names and cells, with the window it was asked for", async () => {
    await buildMemberProfile(ctxA.organizationId, { membershipNumber: 7, firstName: "Ewa" });
    const window = windowFrom("2026");

    expect(await listMembers(ctxA, { page: 1, window })).toEqual({
      rows: [
        {
          membershipNumber: 7,
          firstName: "Ewa",
          lastName: "Member",
          cells: [
            { state: "unpaid" },
            { state: "future" },
            { state: "future" },
            { state: "future" },
          ],
        },
      ],
      page: 1,
      pageCount: 1,
      total: 1,
      currency: "PLN",
      window,
    });
  });

  it("never counts another Organization's Members or Allocations", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId, { membershipNumber: 7 });
    await allocate(ewa, 2026, 6_000);
    const foreign = await buildMemberProfile(orgB, { membershipNumber: 7, lastName: "AAA" });
    await allocate(foreign, 2026, 6_000);
    await allocate(foreign, 2027);

    const result = await listMembers(ctxA, { page: 1, window: windowFrom("2026") });

    expect(result.total).toBe(1);
    expect(states(result.rows[0]?.cells)).toEqual(["partial 6000", "future", "future", "future"]);
  });

  it("shows a completed year as paid on the next read", async () => {
    const ewa = await buildMemberProfile(ctxA.organizationId);
    await allocate(ewa, 2026, 6_000);
    const window = windowFrom("2026");
    expect(states((await listMembers(ctxA, { page: 1, window })).rows[0]?.cells)?.[0]).toBe(
      "partial 6000",
    );

    await allocate(ewa, 2026, 6_000);

    expect(states((await listMembers(ctxA, { page: 1, window })).rows[0]?.cells)?.[0]).toBe("paid");
  });

  it("pages by 50 in the same order as the compact view, at most 200 cells a page", async () => {
    for (let index = 1; index <= 51; index++) {
      await buildMemberProfile(ctxA.organizationId, {
        lastName: `Członek ${String(index).padStart(2, "0")}`,
      });
    }
    const window = windowFrom("2026");

    const first = await listMembers(ctxA, { page: 1, window });
    const clamped = await listMembers(ctxA, { page: 99, window });
    const compact = await listMembers(ctxA, { page: 1 });

    expect(first.rows.map(nameOf)).toEqual(compact.rows.map(nameOf));
    expect(first.rows.flatMap((row) => row.cells)).toHaveLength(200);
    expect(clamped).toMatchObject({ page: 2, pageCount: 2, total: 51 });
    expect(clamped.rows.map((row) => row.lastName)).toEqual(["Członek 51"]);
  });
});
