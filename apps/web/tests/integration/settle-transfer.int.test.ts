// Settle-transfer spec, section 4 at the action boundary: the demo scene, R03, R06 across
// two Transfers, R09 on the server and under two concurrent Settlements, the all-or-nothing
// save (R08), stale, settled, unknown and foreign Transfers, a Member of B, the Rate stored
// on each Allocation, and the safe failure log. The authorization matrix covers who may
// call the action.
import * as core from "@open-members/core";
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { settleTransferAction } from "@/features/settlement/actions";
import * as settlementQueries from "@/features/settlement/queries";
import { createTransferAndSettleAction } from "@/features/transfers/actions";
import { listTransfers } from "@/features/transfers/queries";
import { db } from "@/server/db";
import { requirePermission } from "@/server/guards";
import type { OrgContext } from "@/server/org-context";
import { encode, snapshotDatabase, stableJson, type Encoding } from "./authorization/probes";
import { buildAllocation } from "./builders/allocations";
import { buildDuesRate } from "./builders/dues-rates";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOrganization,
} from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";
import { testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

// A seam for the forced insert failure: the real rules, replaceable once per test.
vi.mock("@open-members/core", async (importOriginal) => {
  const actual = await importOriginal<typeof core>();
  return { ...actual, settleTransfer: vi.fn(actual.settleTransfer) };
});

// A seam for a failed lookup of the next Transfer (#87): the real query, replaceable once.
vi.mock("@/features/settlement/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof settlementQueries>();
  return { ...actual, resolveSettleQueue: vi.fn(actual.resolveSettleQueue) };
});

const NBSP = " ";

let ctx: OrgContext;
let orgB: string;

beforeEach(async () => {
  testRequest.reset();
  vi.restoreAllMocks();
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, sessions, accounts, verifications, users, organizations",
  );
  const org = await buildConfiguredOrganization();
  orgB = (await buildOrganization()).id;
  const operator = await buildMember(org.id, { role: "operator" });
  await signInAs(operator.user.email, operator.password);
  ctx = await requirePermission("transfers.settle");
});

afterAll(async () => {
  await db.$disconnect();
});

type Row = { memberId: string; duesYear: number; amount: string };

function settleInput(transfer: { id: string; version?: number }, rows: Row[]) {
  return {
    transferId: transfer.id,
    version: String(transfer.version ?? 1),
    allocations: JSON.stringify(rows),
  };
}

/** The call's redirect target, or what it returned. */
async function outcome(
  work: Promise<unknown>,
): Promise<{ redirect: string } | { result: unknown }> {
  try {
    return { result: await work };
  } catch (error) {
    const digest = (error as { digest?: unknown }).digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT;")) {
      return { redirect: digest.split(";").slice(2, -2).join(";") };
    }
    throw error;
  }
}

function settle(
  transfer: { id: string; version?: number },
  rows: Row[],
  encoding: Encoding = "object",
  extra: Record<string, string> = {},
) {
  return outcome(
    settleTransferAction(encode({ ...settleInput(transfer, rows), ...extra }, encoding)),
  );
}

async function allocationsOf(transferId: string) {
  const rows = await db.allocation.findMany({
    where: { transferId },
    orderBy: [{ memberId: "asc" }, { duesYear: "asc" }],
  });
  return rows.map((row) => ({
    memberId: row.memberId,
    duesYear: row.duesYear,
    amountMinor: row.amountMinor,
    currency: row.currency,
    rateMinor: row.rateMinor,
    organizationId: row.organizationId,
  }));
}

async function versionOf(transferId: string): Promise<number> {
  return (await db.transfer.findUniqueOrThrow({ where: { id: transferId } })).version;
}

/** A Member's paid-through date, computed by the core from what is stored. */
async function paidThrough(memberId: string): Promise<string | null> {
  const profile = await db.memberProfile.findUniqueOrThrow({ where: { id: memberId } });
  const rates = await db.duesRate.findMany({ where: { organizationId: profile.organizationId } });
  const allocations = await db.allocation.findMany({ where: { memberId } });
  const unwrap = <T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T => {
    if (!result.ok) throw new Error(String(result.error));
    return result.value;
  };
  const date = (value: Date) => unwrap(core.calendarDateFromIso(value.toISOString().slice(0, 10)));
  const schedule = unwrap(
    core.rateSchedule(
      rates.map((rate) => ({
        validFrom: date(rate.validFrom),
        rate: unwrap(core.moneyFromMinorUnits(Number(rate.amountMinor))),
        currency: unwrap(core.currencyFromCode(rate.currency)),
      })),
    ),
  );
  const ledger = unwrap(
    core.duesLedger(
      {
        memberId: core.memberId(memberId),
        organizationId: core.organizationId(profile.organizationId),
        duesStartDate: date(profile.duesStartDate),
        allocations: allocations.map((allocation) => ({
          transferId: core.transferId(allocation.transferId),
          memberId: core.memberId(allocation.memberId),
          duesYear: unwrap(core.duesYearFromNumber(allocation.duesYear)),
          amount: unwrap(core.moneyFromMinorUnits(Number(allocation.amountMinor))),
          currency: unwrap(core.currencyFromCode(allocation.currency)),
          rate: unwrap(core.moneyFromMinorUnits(Number(allocation.rateMinor))),
        })),
      },
      schedule,
    ),
  );
  return ledger.paidThrough;
}

async function demoScene() {
  const ewa = await buildMemberProfile(ctx.organizationId, {
    firstName: "Ewa",
    lastName: "Nowak",
    duesStartDate: "2026-01-10",
  });
  const kuba = await buildMemberProfile(ctx.organizationId, {
    firstName: "Kuba",
    lastName: "Wiśniewski",
    duesStartDate: "2026-02-01",
  });
  const transfer = await buildTransfer(ctx.organizationId, {
    transferDate: "2026-11-20",
    amountMinor: 24_000,
    sender: "Ewa Nowak",
    title: "Składka 2026 Ewa i Kuba",
  });
  return { ewa, kuba, transfer };
}

describe("the demo scene (#17)", () => {
  it.each<Encoding>(["object", "FormData"])(
    "settles 240 zł as 120 zł to Ewa and to Kuba for 2026 from %s input",
    async (encoding) => {
      const { ewa, kuba, transfer } = await demoScene();
      await buildTransfer(ctx.organizationId, { transferDate: "2026-11-01" });

      const result = await settle(
        transfer,
        [
          { memberId: ewa.id, duesYear: 2026, amount: "120" },
          { memberId: kuba.id, duesYear: 2026, amount: "120,00" },
        ],
        encoding,
      );

      expect(result).toEqual({ redirect: `/backoffice/transfers?settled=${transfer.id}` });
      expect(await allocationsOf(transfer.id)).toEqual(
        [ewa.id, kuba.id].sort().map((memberId) => ({
          memberId,
          duesYear: 2026,
          amountMinor: 12_000n,
          currency: "PLN",
          rateMinor: 12_000n,
          organizationId: ctx.organizationId,
        })),
      );
      expect(await versionOf(transfer.id)).toBe(2);
      expect(await paidThrough(ewa.id)).toBe("2026-12-31");
      expect(await paidThrough(kuba.id)).toBe("2026-12-31");

      const page = await listTransfers(ctx, { page: 1, settledId: transfer.id });
      expect(page).toMatchObject({ settledId: transfer.id, total: 2, unsettledTotal: 1 });
      expect(page.rows.map((row) => [row.id, row.settled])).toContainEqual([transfer.id, true]);
    },
  );
});

describe("`then` after a save (#87)", () => {
  const next = { then: "next" };

  it.each<Encoding>(["object", "FormData"])(
    "ends the run at the completion state when nothing comes after, from %s input",
    async (encoding) => {
      const { ewa, kuba, transfer } = await demoScene();

      const result = await settle(
        transfer,
        [
          { memberId: ewa.id, duesYear: 2026, amount: "120" },
          { memberId: kuba.id, duesYear: 2026, amount: "120" },
        ],
        encoding,
        next,
      );

      expect(result).toEqual({ redirect: "/backoffice/transfers/settle/done?settled=1" });
      expect(await allocationsOf(transfer.id)).toHaveLength(2);
    },
  );

  it("Next: opens the next unsettled Transfer after the saved one, skipping settled and earlier ones", async () => {
    const { ewa, kuba, transfer } = await demoScene();
    await buildTransfer(ctx.organizationId, { transferDate: "2026-11-01" });
    const settledLater = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-21" });
    await buildAllocation(ctx.organizationId, {
      transferId: settledLater.id,
      memberId: ewa.id,
      duesYear: 2027,
    });
    const next = await buildTransfer(ctx.organizationId, { transferDate: "2026-11-22" });
    await buildTransfer(orgB, { transferDate: "2026-11-20" });

    const result = await settle(
      transfer,
      [
        { memberId: ewa.id, duesYear: 2026, amount: "120" },
        { memberId: kuba.id, duesYear: 2026, amount: "120" },
      ],
      "FormData",
      { then: "next" },
    );

    // Straight to the Transfer: Next.js does not follow the resolver's second redirect.
    expect(result).toEqual({ redirect: `/backoffice/transfers/${next.id}/settle?settled=1` });
  });

  it("lands on the register when looking up the next Transfer fails, keeping the save", async () => {
    const { ewa, kuba, transfer } = await demoScene();
    // The save commits; the lookup of the next Transfer after it fails.
    vi.mocked(settlementQueries.resolveSettleQueue).mockRejectedValueOnce(
      new Error("Ewa Nowak lookup"),
    );
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await settle(
      transfer,
      [
        { memberId: ewa.id, duesYear: 2026, amount: "120" },
        { memberId: kuba.id, duesYear: 2026, amount: "120" },
      ],
      "FormData",
      { then: "next" },
    );

    expect(result).toEqual({ redirect: `/backoffice/transfers?settled=${transfer.id}` });
    expect(await allocationsOf(transfer.id)).toHaveLength(2);
    expect(logged.mock.calls).toEqual([
      [
        {
          event: "settlement.next_lookup_failed",
          error: expect.objectContaining({ name: "Error" }),
        },
      ],
    ]);
    expect(stableJson(logged.mock.calls)).not.toMatch(/Ewa|Nowak/);
  });

  it.each([
    ["no then", {}],
    ["then=close", { then: "close" }],
    ["an unknown then", { then: "nastepny" }],
  ])("lands on the register as before with %s", async (_, extra) => {
    const { ewa, kuba, transfer } = await demoScene();

    const result = await settle(
      transfer,
      [
        { memberId: ewa.id, duesYear: 2026, amount: "120" },
        { memberId: kuba.id, duesYear: 2026, amount: "120" },
      ],
      "FormData",
      extra,
    );

    expect(result).toEqual({ redirect: `/backoffice/transfers?settled=${transfer.id}` });
  });

  it("Refused: keeps the Transfer and moves nowhere", async () => {
    const { ewa, transfer } = await demoScene();
    const before = await snapshotDatabase();

    const result = await settle(
      transfer,
      [{ memberId: ewa.id, duesYear: 2026, amount: "120" }],
      "FormData",
      next,
    );

    expect(result).toEqual({
      result: {
        ok: false,
        formErrors: [`Przypisz całą kwotę przelewu. Pozostało do przypisania: 120,00${NBSP}zł.`],
        fieldErrors: {},
      },
    });
    expect(await snapshotDatabase()).toEqual(before);
  });

  it("refuses a duplicate submit and a retry after success, keeping one set of Allocations", async () => {
    const { ewa, kuba, transfer } = await demoScene();
    const rows = [
      { memberId: ewa.id, duesYear: 2026, amount: "120" },
      { memberId: kuba.id, duesYear: 2026, amount: "120" },
    ];

    // Two submits of one form at once: one saves, the other is refused by the version claim.
    const both = await Promise.all([
      settle(transfer, rows, "FormData", next),
      settle(transfer, rows, "FormData", next),
    ]);
    expect(both).toEqual(
      expect.arrayContaining([
        { redirect: "/backoffice/transfers/settle/done?settled=1" },
        { result: { ok: false, error: "settlement.already_settled" } },
      ]),
    );

    // The response was lost and the Operator submits the same form again.
    expect(await settle(transfer, rows, "FormData", next)).toEqual({
      result: { ok: false, error: "settlement.already_settled" },
    });
    expect(await allocationsOf(transfer.id)).toHaveLength(2);
    expect(await versionOf(transfer.id)).toBe(2);
  });
});

describe("Rates by year (Q2)", () => {
  it("records each Allocation's year's Rate, with a second Rate row for a later year", async () => {
    await buildDuesRate(ctx.organizationId, { validFrom: "2028-01-01", amountMinor: 15_000 });
    const member = await buildMemberProfile(ctx.organizationId, { duesStartDate: "2026-01-01" });
    const transfer = await buildTransfer(ctx.organizationId, { amountMinor: 39_000 });

    const result = await settle(transfer, [
      { memberId: member.id, duesYear: 2026, amount: "120" },
      { memberId: member.id, duesYear: 2027, amount: "120" },
      { memberId: member.id, duesYear: 2028, amount: "150" },
    ]);

    expect(result).toHaveProperty("redirect");
    expect((await allocationsOf(transfer.id)).map((row) => [row.duesYear, row.rateMinor])).toEqual([
      [2026, 12_000n],
      [2027, 12_000n],
      [2028, 15_000n],
    ]);
    expect(await paidThrough(member.id)).toBe("2028-12-31");
  });

  it("uses a configured Rate of 100 zł", async () => {
    await db.duesRate.updateMany({
      where: { organizationId: ctx.organizationId },
      data: { amountMinor: 10_000n },
    });
    const member = await buildMemberProfile(ctx.organizationId);
    const transfer = await buildTransfer(ctx.organizationId, { amountMinor: 10_000 });

    expect(
      await settle(transfer, [{ memberId: member.id, duesYear: 2026, amount: "100" }]),
    ).toHaveProperty("redirect");
    expect(await paidThrough(member.id)).toBe("2026-12-31");
  });
});

describe("refused Settlements save nothing and keep the version", () => {
  async function expectNothingSaved(transferId: string, before: unknown) {
    expect(await snapshotDatabase()).toEqual(before);
    expect(await versionOf(transferId)).toBe(1);
  }

  it("refuses rows that do not add up to the Transfer (R03)", async () => {
    const { ewa, transfer } = await demoScene();
    const before = await snapshotDatabase();

    const result = await settle(transfer, [{ memberId: ewa.id, duesYear: 2026, amount: "120" }]);

    expect(result).toEqual({
      result: {
        ok: false,
        formErrors: [`Przypisz całą kwotę przelewu. Pozostało do przypisania: 120,00${NBSP}zł.`],
        fieldErrors: {},
      },
    });
    await expectNothingSaved(transfer.id, before);
  });

  it("refuses no rows", async () => {
    const { transfer } = await demoScene();

    expect(await settle(transfer, [])).toEqual({
      result: { ok: false, formErrors: ["Dodaj co najmniej jednego członka."], fieldErrors: {} },
    });
  });

  it("refuses more than is due for a year, after the version bump (R09)", async () => {
    const { ewa, kuba, transfer } = await demoScene();
    const before = await snapshotDatabase();

    const result = await settle(transfer, [
      { memberId: ewa.id, duesYear: 2026, amount: "130" },
      { memberId: kuba.id, duesYear: 2026, amount: "110" },
    ]);

    expect(result).toEqual({
      result: {
        ok: false,
        formErrors: [],
        fieldErrors: {
          "allocations.0.amount": [
            `Kwota przekracza składkę należną za rok 2026 (należne: 120,00${NBSP}zł).`,
          ],
        },
      },
    });
    await expectNothingSaved(transfer.id, before);
  });

  it("reports every failed row together", async () => {
    const { ewa, kuba, transfer } = await demoScene();

    const result = await settle(transfer, [
      { memberId: ewa.id, duesYear: 2025, amount: "120" },
      { memberId: kuba.id, duesYear: 2026, amount: "0" },
      { memberId: kuba.id, duesYear: 2037, amount: "60" },
      { memberId: ewa.id, duesYear: 2027, amount: "60" },
      { memberId: ewa.id, duesYear: 2027, amount: "60" },
    ]);

    expect(result).toEqual({
      result: {
        ok: false,
        formErrors: [],
        fieldErrors: {
          "allocations.0.year": ["Składki tego członka są należne od roku 2026."],
          "allocations.1.amount": ["Podaj kwotę większą od zera."],
          "allocations.2.year": ["Wybierz rok z listy."],
          "allocations.4.year": ["Rok 2027 jest już przypisany temu członkowi."],
        },
      },
    });
  });

  it("reports an amount that does not convert together with the other rows' failures", async () => {
    const { ewa, kuba, transfer } = await demoScene();

    const result = await settle(transfer, [
      { memberId: ewa.id, duesYear: 2026, amount: "0,001" },
      { memberId: kuba.id, duesYear: 2025, amount: "120" },
      { memberId: ewa.id, duesYear: 2026, amount: "60" },
    ]);

    expect(result).toEqual({
      result: {
        ok: false,
        formErrors: [],
        fieldErrors: {
          "allocations.0.amount": ["Kwota ma za dużo miejsc po przecinku."],
          "allocations.1.year": ["Składki tego członka są należne od roku 2026."],
          "allocations.2.year": ["Rok 2026 jest już przypisany temu członkowi."],
        },
      },
    });
    expect(await versionOf(transfer.id)).toBe(1);
  });

  it("refuses an amount with more decimals than the currency has", async () => {
    const { ewa, transfer } = await demoScene();

    expect(await settle(transfer, [{ memberId: ewa.id, duesYear: 2026, amount: "0,001" }])).toEqual(
      {
        result: {
          ok: false,
          formErrors: [],
          fieldErrors: { "allocations.0.amount": ["Kwota ma za dużo miejsc po przecinku."] },
        },
      },
    );
    expect(await versionOf(transfer.id)).toBe(1);
  });

  it.each([
    ["a Member of another Organization", "B"],
    ["an unknown Member", "unknown"],
  ])("refuses %s on that row, the same way", async (_, kind) => {
    const { ewa, transfer } = await demoScene();
    const memberOfB = await buildMemberProfile(orgB, { duesStartDate: "2026-01-01" });
    const other = kind === "B" ? memberOfB.id : randomUUID();
    const before = await snapshotDatabase();

    const result = await settle(transfer, [
      { memberId: ewa.id, duesYear: 2026, amount: "120" },
      { memberId: other, duesYear: 2026, amount: "120" },
    ]);

    expect(result).toEqual({
      result: {
        ok: false,
        formErrors: [],
        fieldErrors: { "allocations.1.member": ["Nie znaleziono członka. Odśwież stronę."] },
      },
    });
    await expectNothingSaved(transfer.id, before);
  });

  it("refuses a stale form", async () => {
    const { ewa, kuba, transfer } = await demoScene();
    await db.transfer.update({ where: { id: transfer.id }, data: { version: 2 } });
    const before = await snapshotDatabase();

    const result = await settle({ id: transfer.id, version: 1 }, [
      { memberId: ewa.id, duesYear: 2026, amount: "120" },
      { memberId: kuba.id, duesYear: 2026, amount: "120" },
    ]);

    expect(result).toEqual({ result: { ok: false, error: "settlement.stale" } });
    expect(await snapshotDatabase()).toEqual(before);
  });

  it("refuses a Transfer settled after the form loaded, writing nothing", async () => {
    const { ewa, kuba, transfer } = await demoScene();
    const rows = [
      { memberId: ewa.id, duesYear: 2026, amount: "120" },
      { memberId: kuba.id, duesYear: 2026, amount: "120" },
    ];
    expect(await settle(transfer, rows)).toHaveProperty("redirect");
    const before = await snapshotDatabase();

    // The second Operator's form still carries version 1; a fresh one carries 2.
    expect(await settle(transfer, rows)).toEqual({
      result: { ok: false, error: "settlement.already_settled" },
    });
    expect(await settle({ id: transfer.id, version: 2 }, rows)).toEqual({
      result: { ok: false, error: "settlement.already_settled" },
    });
    expect(await snapshotDatabase()).toEqual(before);
  });

  it("refuses a retry of a saved form as already settled, keeping one set of Allocations", async () => {
    // The response to the first save is lost and the Operator submits the same form again.
    const { ewa, kuba, transfer } = await demoScene();
    const rows = [
      { memberId: ewa.id, duesYear: 2026, amount: "120" },
      { memberId: kuba.id, duesYear: 2026, amount: "120" },
    ];

    expect(await settle(transfer, rows, "FormData")).toEqual({
      redirect: `/backoffice/transfers?settled=${transfer.id}`,
    });
    expect(await settle(transfer, rows, "FormData")).toEqual({
      result: { ok: false, error: "settlement.already_settled" },
    });
    expect(await allocationsOf(transfer.id)).toHaveLength(2);
    expect(await versionOf(transfer.id)).toBe(2);
  });

  it.each([
    ["another Organization's Transfer", "B"],
    ["an unknown Transfer", "unknown"],
  ])("answers %s as not found", async (_, kind) => {
    const transferOfB = await buildTransfer(orgB);
    const memberOfB = await buildMemberProfile(orgB);
    const id = kind === "B" ? transferOfB.id : randomUUID();
    const before = await snapshotDatabase();

    const result = await settle({ id }, [
      { memberId: memberOfB.id, duesYear: 2026, amount: "120" },
    ]);

    expect(result).toEqual({ result: { ok: false, error: "transfer.not_found" } });
    expect(await snapshotDatabase()).toEqual(before);
  });
});

describe("a Settlement started from „Zapisz i rozlicz” (D16)", () => {
  it("leaves the Transfer saved and unsettled when the Settlement is refused", async () => {
    const ewa = await buildMemberProfile(ctx.organizationId, { duesStartDate: "2026-01-10" });
    const created = await outcome(
      createTransferAndSettleAction({
        transferDate: "2026-11-20",
        amount: "240,00",
        sender: "Ewa Nowak",
        title: "Składka 2026 Ewa i Kuba",
      }),
    );
    const [transfer] = await db.transfer.findMany();
    expect(created).toEqual({
      redirect: `/backoffice/transfers/${transfer?.id}/settle?from=new`,
    });

    const refused = await settle({ id: transfer?.id ?? "" }, [
      { memberId: ewa.id, duesYear: 2026, amount: "120" },
    ]);

    expect(refused).toMatchObject({ result: { ok: false, formErrors: [expect.any(String)] } });
    expect(await db.transfer.count()).toBe(1);
    expect(await versionOf(transfer?.id ?? "")).toBe(1);
    expect(await listTransfers(ctx, { page: 1 })).toMatchObject({ total: 1, unsettledTotal: 1 });
  });
});

describe("R06 across two Transfers", () => {
  it("moves the paid-through date only when a later 60 zł completes the year", async () => {
    const member = await buildMemberProfile(ctx.organizationId, { duesStartDate: "2025-03-01" });
    const earlier = await buildTransfer(ctx.organizationId, { amountMinor: 12_000 });
    await buildAllocation(ctx.organizationId, {
      transferId: earlier.id,
      memberId: member.id,
      duesYear: 2025,
    });
    const first = await buildTransfer(ctx.organizationId, { amountMinor: 6_000 });
    const second = await buildTransfer(ctx.organizationId, { amountMinor: 6_000 });
    expect(await paidThrough(member.id)).toBe("2025-12-31");

    expect(
      await settle(first, [{ memberId: member.id, duesYear: 2026, amount: "60" }]),
    ).toHaveProperty("redirect");
    expect(await paidThrough(member.id)).toBe("2025-12-31");

    expect(
      await settle(second, [{ memberId: member.id, duesYear: 2026, amount: "60" }]),
    ).toHaveProperty("redirect");
    expect(await paidThrough(member.id)).toBe("2026-12-31");
  });

  it("covers a skipped year from a January Transfer of the next year (R04)", async () => {
    const member = await buildMemberProfile(ctx.organizationId, { duesStartDate: "2025-01-01" });
    const earlier = await buildTransfer(ctx.organizationId, { amountMinor: 12_000 });
    await buildAllocation(ctx.organizationId, {
      transferId: earlier.id,
      memberId: member.id,
      duesYear: 2025,
    });
    const january = await buildTransfer(ctx.organizationId, {
      transferDate: "2027-01-15",
      amountMinor: 12_000,
    });

    expect(
      await settle(january, [{ memberId: member.id, duesYear: 2026, amount: "120" }]),
    ).toHaveProperty("redirect");
    expect(await paidThrough(member.id)).toBe("2026-12-31");
  });
});

describe("two Settlements racing for one Member's year (E3)", () => {
  it("saves exactly one and refuses the other with exceeds_due", async () => {
    const member = await buildMemberProfile(ctx.organizationId);
    const first = await buildTransfer(ctx.organizationId, { amountMinor: 12_000 });
    const second = await buildTransfer(ctx.organizationId, { amountMinor: 12_000 });
    const row = { memberId: member.id, duesYear: 2026, amount: "120" };

    const results = await Promise.all([settle(first, [row]), settle(second, [row])]);

    const redirects = results.filter((result) => "redirect" in result);
    const refusals = results.filter((result) => "result" in result);
    expect(redirects).toHaveLength(1);
    expect(refusals).toEqual([
      {
        result: {
          ok: false,
          formErrors: [],
          fieldErrors: {
            "allocations.0.amount": [
              `Kwota przekracza składkę należną za rok 2026 (należne: 0,00${NBSP}zł).`,
            ],
          },
        },
      },
    ]);
    const stored = await db.allocation.aggregate({
      where: { memberId: member.id, duesYear: 2026 },
      _sum: { amountMinor: true },
    });
    expect(stored._sum.amountMinor).toBe(12_000n);
    expect(
      (await listTransfers(ctx, { page: 1 })).unsettledTotal,
      "the refused Transfer stays unsettled",
    ).toBe(1);
  });

  it("serialises two Operators settling the same Transfer (E2)", async () => {
    const { ewa, kuba, transfer } = await demoScene();
    const rows = [
      { memberId: ewa.id, duesYear: 2026, amount: "120" },
      { memberId: kuba.id, duesYear: 2026, amount: "120" },
    ];

    const results = await Promise.all([settle(transfer, rows), settle(transfer, rows)]);

    expect(results.filter((result) => "redirect" in result)).toHaveLength(1);
    expect(results.filter((result) => "result" in result)).toEqual([
      { result: { ok: false, error: "settlement.already_settled" } },
    ]);
    expect(await allocationsOf(transfer.id)).toHaveLength(2);
  });
});

describe("the safe failure path (R08, E12)", () => {
  it("saves no Allocation and keeps the version when the last insert fails", async () => {
    const { ewa, kuba, transfer } = await demoScene();
    // The real rules decide; the seam then makes the third Allocation break a CHECK.
    const actual = await vi.importActual<typeof core>("@open-members/core");
    vi.mocked(core.settleTransfer).mockImplementationOnce((input) => {
      const real = actual.settleTransfer(input);
      if (!real.ok) return real;
      const allocations = real.value.allocations.map((allocation, index, all) =>
        index === all.length - 1 ? { ...allocation, rate: 0 as core.Money } : allocation,
      );
      return core.ok({ ...real.value, allocations });
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const before = await snapshotDatabase();

    const result = await settle(
      transfer,
      [
        { memberId: ewa.id, duesYear: 2026, amount: "120" },
        { memberId: kuba.id, duesYear: 2026, amount: "60" },
        { memberId: kuba.id, duesYear: 2027, amount: "60" },
      ],
      "FormData",
      // A failed save never moves on (#87).
      { then: "next" },
    );

    expect(result).toEqual({ result: { ok: false, error: "settlement.save_failed" } });
    await expect(snapshotDatabase()).resolves.toEqual(before);
    expect(await versionOf(transfer.id)).toBe(1);
    expect((await listTransfers(ctx, { page: 1 })).rows[0]?.settled).toBe(false);
    expect(logged.mock.calls).toEqual([
      [
        {
          event: "settlement.save_failed",
          action: "settleTransferAction",
          error: expect.objectContaining({ name: expect.any(String) }),
        },
      ],
    ]);
    const serialized = stableJson(logged.mock.calls);
    expect(serialized).not.toMatch(/Ewa|Nowak|Składka|240|12000|allocations_rate_minor_range/);
  });

  it("answers save_failed and logs only the rates code when the Organization has no Rate", async () => {
    const { ewa, kuba, transfer } = await demoScene();
    await db.duesRate.deleteMany({ where: { organizationId: ctx.organizationId } });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await settle(transfer, [
      { memberId: ewa.id, duesYear: 2026, amount: "120" },
      { memberId: kuba.id, duesYear: 2026, amount: "120" },
    ]);

    expect(result).toEqual({ result: { ok: false, error: "settlement.save_failed" } });
    expect(await versionOf(transfer.id)).toBe(1);
    expect(logged.mock.calls).toEqual([
      [
        {
          event: "settlement.save_failed",
          action: "settleTransferAction",
          error: { name: "RatesNotConfigured" },
          reason: "rates.empty",
        },
      ],
    ]);
  });
});
