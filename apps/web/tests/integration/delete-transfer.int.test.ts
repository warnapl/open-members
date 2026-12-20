// Edit-transfer spec, section 4 "Deletion" at the action boundary: an unsettled and a settled
// Transfer deleted, the years a settled one paid reopened at their own Rate (R06, D03), all
// or nothing (R08), stale after a Settlement, a second Settlement after the preview (E4),
// unknown and foreign Transfers, the redirect page (E7), two concurrent deletions (E2) and
// the safe failure log. The authorization matrix covers who may call the action.
import * as core from "@open-members/core";
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { settleTransferAction } from "@/features/settlement/actions";
import { deleteTransferAction } from "@/features/transfers/actions";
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
  ctx = await requirePermission("transfers.delete");
});

afterAll(async () => {
  await db.$disconnect();
});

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

function remove(
  transfer: { id: string; version?: number },
  encoding: Encoding = "object",
  version = transfer.version ?? 1,
) {
  return outcome(
    deleteTransferAction(encode({ transferId: transfer.id, version: String(version) }, encoding)),
  );
}

const exists = async (id: string) => (await db.transfer.count({ where: { id } })) === 1;

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
}

/** A Member's dues computed by the core from what is stored, as every reader does (#17). */
async function ledgerOf(memberId: string) {
  const profile = await db.memberProfile.findUniqueOrThrow({ where: { id: memberId } });
  const rates = await db.duesRate.findMany({ where: { organizationId: profile.organizationId } });
  const allocations = await db.allocation.findMany({ where: { memberId } });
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
  return unwrap(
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
}

const year = (value: number) => unwrap(core.duesYearFromNumber(value));

describe("an unsettled Transfer (Delta › An Operator deletes a Transfer after a confirmation)", () => {
  it.each<Encoding>(["object", "FormData"])(
    "deletes a Transfer that is not dues from %s input, and „Nierozliczone” drops",
    async (encoding) => {
      await buildTransfer(ctx.organizationId, { transferDate: "2026-11-22" });
      const donation = await buildTransfer(ctx.organizationId, {
        transferDate: "2026-11-21",
        title: "Darowizna",
      });
      await buildTransfer(ctx.organizationId, { transferDate: "2026-11-20" });
      const before = await snapshotDatabase();

      expect(await remove(donation, encoding)).toEqual({
        redirect: "/backoffice/transfers?deleted=1&page=1",
      });

      expect(await exists(donation.id)).toBe(false);
      // Only that row goes; no other table changes (#15 handoff: only the register).
      expect(await snapshotDatabase()).toEqual({
        ...before,
        transfers: (before.transfers ?? []).filter((row) => row.id !== donation.id),
      });
      expect(await listTransfers(ctx, { page: 1 })).toMatchObject({ total: 2, unsettledTotal: 2 });
    },
  );

  it("deletes one of two duplicates and leaves the other unchanged (D28)", async () => {
    const fields = { transferDate: "2026-11-20", amountMinor: 24_000, sender: "Ewa", title: "S" };
    const first = await buildTransfer(ctx.organizationId, fields);
    const duplicate = await buildTransfer(ctx.organizationId, fields);
    const kept = await db.transfer.findUniqueOrThrow({ where: { id: first.id } });

    await remove(duplicate);

    expect(await exists(duplicate.id)).toBe(false);
    expect(await db.transfer.findUniqueOrThrow({ where: { id: first.id } })).toEqual(kept);
  });
});

describe("a settled Transfer (Delta › settlement)", () => {
  it("deletes it with every Allocation, leaves other Transfers' Allocations, and reopens Ewa's 2026 at its own Rate", async () => {
    await buildDuesRate(ctx.organizationId, { validFrom: "2028-01-01", amountMinor: 15_000 });
    const ewa = await buildMemberProfile(ctx.organizationId, {
      firstName: "Ewa",
      lastName: "Nowak",
      duesStartDate: "2026-01-10",
    });
    const kuba = await buildMemberProfile(ctx.organizationId, { duesStartDate: "2026-02-01" });
    const deleted = await buildTransfer(ctx.organizationId, { amountMinor: 24_000, version: 2 });
    const other = await buildTransfer(ctx.organizationId, { amountMinor: 12_000, version: 2 });
    await buildAllocation(ctx.organizationId, { transferId: deleted.id, memberId: ewa.id });
    await buildAllocation(ctx.organizationId, { transferId: deleted.id, memberId: kuba.id });
    const kept = await buildAllocation(ctx.organizationId, {
      transferId: other.id,
      memberId: kuba.id,
      duesYear: 2027,
    });
    expect((await ledgerOf(ewa.id)).paidThrough).toBe("2026-12-31");

    expect(await remove(deleted)).toEqual({ redirect: "/backoffice/transfers?deleted=1&page=1" });

    expect(await exists(deleted.id)).toBe(false);
    expect(await db.allocation.findMany()).toEqual([kept]);
    const ledger = await ledgerOf(ewa.id);
    expect(ledger.paidThrough).toBeNull();
    expect(ledger.yearDues(year(2026)).due).toBe(12_000);
    // Kuba's 2027 stays but no longer counts, because 2026 is unpaid (R06).
    expect((await ledgerOf(kuba.id)).paidThrough).toBeNull();
    expect(await listTransfers(ctx, { page: 1 })).toMatchObject({ total: 1, unsettledTotal: 0 });
  });

  it("refuses with transfer.stale when the Transfer was settled after the confirmation loaded", async () => {
    const member = await buildMemberProfile(ctx.organizationId);
    const transfer = await buildTransfer(ctx.organizationId, { amountMinor: 12_000 });
    // The confirmation showed version 1, unsettled. Then another Operator settles it.
    expect(
      await outcome(
        settleTransferAction({
          transferId: transfer.id,
          version: "1",
          allocations: JSON.stringify([{ memberId: member.id, duesYear: 2026, amount: "120" }]),
        }),
      ),
    ).toEqual({ redirect: `/backoffice/transfers?settled=${transfer.id}` });
    const before = await snapshotDatabase();

    expect(await remove(transfer, "object", 1)).toEqual({
      result: { ok: false, error: "transfer.stale" },
    });
    expect(await snapshotDatabase()).toEqual(before);
  });

  it("deletes with the displayed version after another Transfer settled the same year (E4)", async () => {
    const member = await buildMemberProfile(ctx.organizationId, { duesStartDate: "2026-01-01" });
    const first = await buildTransfer(ctx.organizationId, { amountMinor: 6_000, version: 2 });
    await buildAllocation(ctx.organizationId, {
      transferId: first.id,
      memberId: member.id,
      amountMinor: 6_000,
    });
    // The preview loaded here, at version 2. Another Operator settles a second Transfer.
    const second = await buildTransfer(ctx.organizationId, { amountMinor: 6_000 });
    await outcome(
      settleTransferAction({
        transferId: second.id,
        version: "1",
        allocations: JSON.stringify([{ memberId: member.id, duesYear: 2026, amount: "60" }]),
      }),
    );
    expect((await ledgerOf(member.id)).paidThrough).toBe("2026-12-31");

    expect(await remove(first, "object", 2)).toEqual({
      redirect: "/backoffice/transfers?deleted=1&page=1",
    });

    expect(await db.allocation.findMany({ select: { transferId: true } })).toEqual([
      { transferId: second.id },
    ]);
    expect((await ledgerOf(member.id)).yearDues(year(2026)).due).toBe(6_000);
  });
});

describe("a refused deletion", () => {
  it("refuses a version another write moved on (transfer.stale)", async () => {
    const transfer = await buildTransfer(ctx.organizationId);
    await db.transfer.update({ where: { id: transfer.id }, data: { version: 2, title: "Inny" } });
    const before = await snapshotDatabase();

    expect(await remove(transfer, "object", 1)).toEqual({
      result: { ok: false, error: "transfer.stale" },
    });
    expect(await snapshotDatabase()).toEqual(before);
  });

  it.each([
    ["an unknown id", "unknown"],
    ["a Transfer of another Organization", "B"],
  ])("answers %s with transfer.not_found and deletes nothing", async (_, kind) => {
    const ofB = await buildTransfer(orgB, { sender: "B-Obca", title: "B-Składka" });
    const id = kind === "B" ? ofB.id : randomUUID();
    const before = await snapshotDatabase();

    expect(await remove({ id })).toEqual({ result: { ok: false, error: "transfer.not_found" } });
    expect(await snapshotDatabase()).toEqual(before);
  });

  it("answers a re-sent deletion with transfer.not_found (E5, Already deleted)", async () => {
    const transfer = await buildTransfer(ctx.organizationId);
    await remove(transfer);

    expect(await remove(transfer)).toEqual({ result: { ok: false, error: "transfer.not_found" } });
  });

  it("lets exactly one of two concurrent deletions win (E2)", async () => {
    const transfer = await buildTransfer(ctx.organizationId);

    const results = await Promise.all([remove(transfer), remove(transfer)]);

    expect(results).toEqual(
      expect.arrayContaining([
        { redirect: "/backoffice/transfers?deleted=1&page=1" },
        { result: { ok: false, error: "transfer.not_found" } },
      ]),
    );
    expect(await exists(transfer.id)).toBe(false);
  });
});

describe("the redirect page", () => {
  /** `count` Transfers dated one day apart, newest first: 2026-11-30, 2026-11-29, … */
  async function buildDescending(count: number) {
    const start = Date.UTC(2026, 10, 30);
    const transfers = [];
    for (let index = 0; index < count; index++) {
      const day = new Date(start - index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      transfers.push(await buildTransfer(ctx.organizationId, { transferDate: day }));
    }
    return transfers;
  }

  it("lands on the page the Transfer was on", async () => {
    const transfers = await buildDescending(52);

    expect(await remove(transfers[50] ?? { id: "" })).toEqual({
      redirect: "/backoffice/transfers?deleted=1&page=2",
    });
  });

  it("lands on a page that no longer exists when the Transfer was its only row, which the register clamps (E7)", async () => {
    const transfers = await buildDescending(51);

    expect(await remove(transfers[50] ?? { id: "" })).toEqual({
      redirect: "/backoffice/transfers?deleted=1&page=2",
    });
    expect(await listTransfers(ctx, { page: 2 })).toMatchObject({ page: 1, pageCount: 1 });
  });
});

describe("a failed deletion (R08, E12)", () => {
  it("keeps the Allocations and the Transfer when deleting fails after the Allocations went", async () => {
    const member = await buildMemberProfile(ctx.organizationId);
    const sender = "Zofia Unikalna-Nadawczyni";
    const title = "Tytuł-Znacznik-7731";
    const transfer = await buildTransfer(ctx.organizationId, {
      sender,
      title,
      amountMinor: 77_777,
      version: 2,
    });
    await buildAllocation(ctx.organizationId, { transferId: transfer.id, memberId: member.id });
    // Raises on the Transfer's delete, after `allocation.deleteMany` ran in the same
    // transaction; its message quotes the row. No seam in production code.
    await db.$executeRawUnsafe(`
      CREATE FUNCTION fail_transfer_delete() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'Failing row contains (%, %)', OLD.sender, OLD.title; END;
      $$ LANGUAGE plpgsql`);
    await db.$executeRawUnsafe(
      "CREATE TRIGGER fail_transfer_delete BEFORE DELETE ON transfers FOR EACH ROW EXECUTE FUNCTION fail_transfer_delete()",
    );
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const before = await snapshotDatabase();

      const result = await remove(transfer, "object", 2);

      expect(result).toEqual({ result: { ok: false, error: "transfer.delete_failed" } });
      expect(await snapshotDatabase()).toEqual(before);
      expect(logged.mock.calls).toEqual([
        [
          {
            event: "transfer.delete_failed",
            action: "deleteTransferAction",
            error: expect.objectContaining({ name: expect.any(String) }),
          },
        ],
      ]);
      const serialized = stableJson([logged.mock.calls, result]);
      for (const secret of [sender, title, "77777", "777,77", "Failing row"]) {
        expect(serialized).not.toContain(secret);
      }
    } finally {
      await db.$executeRawUnsafe("DROP TRIGGER fail_transfer_delete ON transfers");
      await db.$executeRawUnsafe("DROP FUNCTION fail_transfer_delete()");
    }
  });
});

describe("the hidden fields", () => {
  it("reads a malformed version as an unreadable form and deletes nothing", async () => {
    const transfer = await buildTransfer(ctx.organizationId);
    const before = await snapshotDatabase();

    expect(await deleteTransferAction({ transferId: transfer.id, version: "1.5" })).toEqual({
      ok: false,
      formErrors: [],
      fieldErrors: {
        version: ["Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie."],
      },
    });
    expect(await snapshotDatabase()).toEqual(before);
  });
});
