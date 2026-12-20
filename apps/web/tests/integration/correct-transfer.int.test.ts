// Edit-transfer spec, section 4 "Correction" at the action boundary: each field corrected
// under #15's rules, the stored currency kept, settled, stale, unknown and foreign Transfers
// refused with nothing written, a correction that changes only `transfers`, the register's
// corrected page, and the safe failure log. The authorization matrix covers who may call it.
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { correctTransferAction } from "@/features/transfers/actions";
import { todayInWarsaw } from "@/features/transfers/dates";
import { listTransfers } from "@/features/transfers/queries";
import { db } from "@/server/db";
import { requirePermission } from "@/server/guards";
import type { OrgContext } from "@/server/org-context";
import { encode, snapshotDatabase, stableJson, type Encoding } from "./authorization/probes";
import { buildAllocation } from "./builders/allocations";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOrganization,
} from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";
import { redirectTarget, testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

// Synthetic values only (engineering standards, principle 5).
const ORIGINAL = {
  transferDate: "2026-11-20",
  amountMinor: 24_000,
  sender: "Ewa Nowak",
  title: "Skladka 2026",
};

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
  ctx = await requirePermission("transfers.edit");
});

afterAll(async () => {
  await db.$disconnect();
});

/** The form's fields for `transfer` as the edit page fills them, with `changes` applied. */
function correction(
  transfer: { id: string; version?: number },
  changes: Partial<Record<"transferDate" | "amount" | "sender" | "title" | "version", string>> = {},
) {
  return {
    transferId: transfer.id,
    version: String(transfer.version ?? 1),
    transferDate: ORIGINAL.transferDate,
    amount: "240,00",
    sender: ORIGINAL.sender,
    title: ORIGINAL.title,
    ...changes,
  };
}

/** A date in Europe/Warsaw `days` from today. */
function warsawDay(days: number): string {
  return todayInWarsaw(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

async function rowOf(id: string) {
  return db.transfer.findUniqueOrThrow({ where: { id } });
}

/** The call returns `expected` and no application table changes. */
async function expectNothingWritten(run: () => Promise<unknown>, expected: unknown) {
  const before = await snapshotDatabase();
  expect(await run()).toEqual(expected);
  expect(await snapshotDatabase()).toEqual(before);
}

describe("a valid correction (Delta › An Operator corrects an unsettled Transfer)", () => {
  it.each<Encoding>(["object", "FormData"])(
    "corrects a typo in the title from %s input and lands on the corrected row",
    async (encoding) => {
      const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
      const before = await snapshotDatabase();

      const target = await redirectTarget(
        correctTransferAction(encode(correction(transfer, { title: "Składka 2026" }), encoding)),
      );

      expect(target).toBe(`/backoffice/transfers?corrected=${transfer.id}`);
      const row = await rowOf(transfer.id);
      expect(row).toMatchObject({
        transferDate: new Date("2026-11-20T00:00:00.000Z"),
        amountMinor: 24_000n,
        currency: "PLN",
        sender: "Ewa Nowak",
        title: "Składka 2026",
        version: 2,
      });
      expect(row.updatedAt.getTime()).toBeGreaterThanOrEqual(transfer.updatedAt.getTime());
      // Only the corrected row of `transfers` changes (#15 handoff: only the register).
      const after = await snapshotDatabase();
      expect({ ...after, transfers: [] }).toEqual({ ...before, transfers: [] });
      expect(after.transfers?.filter((r) => r.id !== transfer.id)).toEqual(
        before.transfers?.filter((r) => r.id !== transfer.id),
      );

      const page = await listTransfers(ctx, { page: 1, correctedId: transfer.id });
      expect(page).toMatchObject({ correctedId: transfer.id, unsettledTotal: 1 });
      expect(page.rows).toEqual([
        expect.objectContaining({ id: transfer.id, title: "Składka 2026", settled: false }),
      ]);
    },
  );

  it.each([
    ["the date", { transferDate: "2026-11-18" }, { transferDate: new Date("2026-11-18") }],
    ["the amount", { amount: "1 234,5" }, { amountMinor: 123_450n }],
    ["the Sender, trimmed", { sender: "  Ewa Kowalska " }, { sender: "Ewa Kowalska" }],
    ["the title, trimmed", { title: " Składka 2027 " }, { title: "Składka 2027" }],
  ])("corrects %s", async (_, changes, expected) => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);

    await redirectTarget(correctTransferAction(correction(transfer, changes)));

    expect(await rowOf(transfer.id)).toMatchObject({
      transferDate: new Date("2026-11-20T00:00:00.000Z"),
      amountMinor: 24_000n,
      sender: "Ewa Nowak",
      title: "Skladka 2026",
      ...expected,
      version: 2,
    });
  });

  it("saves a correction that changes nothing, moving the version (E9)", async () => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);

    const target = await redirectTarget(correctTransferAction(correction(transfer)));

    expect(target).toBe(`/backoffice/transfers?corrected=${transfer.id}`);
    const row = await rowOf(transfer.id);
    expect(row).toMatchObject({ title: "Skladka 2026", version: 2 });
    expect(row.updatedAt.getTime()).toBeGreaterThan(transfer.updatedAt.getTime());
  });

  it("opens the register on the page that now holds a backdated Transfer (E8)", async () => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
    for (let index = 0; index < 50; index++) {
      await buildTransfer(ctx.organizationId, { transferDate: "2026-11-10" });
    }

    await redirectTarget(
      correctTransferAction(correction(transfer, { transferDate: "2026-01-15" })),
    );

    const page = await listTransfers(ctx, { page: 1, correctedId: transfer.id });
    expect(page).toMatchObject({ page: 2, correctedId: transfer.id });
  });

  it("keeps the stored currency when the Organization's has changed", async () => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
    // A currency the core does not support: reading it in place of the Transfer's would fail.
    await db.organization.update({ where: { id: ctx.organizationId }, data: { currency: "EUR" } });

    await redirectTarget(correctTransferAction(correction(transfer, { amount: "120,50" })));

    expect(await rowOf(transfer.id)).toMatchObject({
      amountMinor: 12_050n,
      currency: "PLN",
      version: 2,
    });
  });
});

describe("an invalid correction (Delta › Invalid correction)", () => {
  it.each([
    ["the amount 0", { amount: "0" }, { amount: ["Kwota musi być większa od zera."] }],
    [
      "a date after today",
      { transferDate: warsawDay(1) },
      { transferDate: ["Data przelewu nie może być późniejsza niż dzisiaj."] },
    ],
    ["an empty Sender", { sender: " " }, { sender: ["Podaj nadawcę przelewu."] }],
    [
      "a title of 141 characters",
      { title: "x".repeat(141) },
      { title: ["Tytuł może mieć najwyżej 140 znaków."] },
    ],
    ["three decimals", { amount: "1,005" }, { amount: ["Kwota ma za dużo miejsc po przecinku."] }],
    ["a malformed amount", { amount: "abc" }, { amount: ["Podaj kwotę, np. 120 lub 120,50."] }],
  ])("refuses %s with #15's message and writes nothing", async (_, changes, fieldErrors) => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);

    await expectNothingWritten(() => correctTransferAction(correction(transfer, changes)), {
      ok: false,
      formErrors: [],
      fieldErrors,
    });
  });

  it.each([
    ["a malformed id", { transferId: "not-a-uuid" }],
    ["a missing version", { version: undefined }],
    ["version 0", { version: "0" }],
  ])("reads %s as an unreadable form and writes nothing", async (_, hidden) => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
    const input: Record<string, string | undefined> = { ...correction(transfer), ...hidden };

    const before = await snapshotDatabase();
    const result = await correctTransferAction(input);
    expect(result).toMatchObject({ ok: false, formErrors: [] });
    const messages = Object.values((result as { fieldErrors: object }).fieldErrors).flat();
    expect(new Set(messages)).toEqual(
      new Set(["Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie."]),
    );
    expect(await snapshotDatabase()).toEqual(before);
  });
});

describe("a refused correction", () => {
  async function settledTransfer() {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
    const member = await buildMemberProfile(ctx.organizationId);
    await buildAllocation(ctx.organizationId, {
      transferId: transfer.id,
      memberId: member.id,
      amountMinor: 12_000,
    });
    return transfer;
  }

  it("refuses a settled Transfer before any field check (Delta › A settled Transfer cannot be corrected)", async () => {
    const transfer = await settledTransfer();

    await expectNothingWritten(
      () => correctTransferAction(correction(transfer, { amount: "0", title: "Nowy" })),
      { ok: false, error: "transfer.settled" },
    );
  });

  it("refuses a Transfer settled after the form loaded (Settled while the form was open)", async () => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
    const posted = correction(transfer, { title: "Składka 2026" });
    // What a Settlement does: claim the version, then save the Allocations (#17, section 4).
    await db.transfer.update({ where: { id: transfer.id }, data: { version: 2 } });
    const member = await buildMemberProfile(ctx.organizationId);
    await buildAllocation(ctx.organizationId, { transferId: transfer.id, memberId: member.id });

    await expectNothingWritten(() => correctTransferAction(posted), {
      ok: false,
      error: "transfer.settled",
    });
  });

  /**
   * Runs `write` in a transaction that holds the Transfer's row lock while the correction
   * starts: the correction's classification read sees the Transfer unsettled at version 1,
   * its update waits on the lock, and the write commits before the update re-checks. So the
   * miss is classified after the update (spec, section 4, step 4), not by the first read.
   */
  async function correctDuring(
    transferId: string,
    posted: Record<string, string>,
    write: (tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<unknown>,
  ) {
    let locked!: () => void;
    let release!: () => void;
    const lockTaken = new Promise<void>((resolve) => (locked = resolve));
    const released = new Promise<void>((resolve) => (release = resolve));
    const writer = db.$transaction(
      async (tx) => {
        await tx.transfer.update({ where: { id: transferId }, data: { version: 2 } });
        await write(tx);
        locked();
        await released;
      },
      { timeout: 20_000 },
    );
    await lockTaken;
    const correcting = correctTransferAction(posted);
    // Wait until the correction's update is blocked on the row lock.
    for (let attempt = 0; ; attempt++) {
      const [waiting] = await db.$queryRaw<{ count: bigint }[]>`
        SELECT count(*) AS count FROM pg_locks WHERE NOT granted`;
      if ((waiting?.count ?? 0n) > 0n) break;
      if (attempt > 200) throw new Error("The correction never waited on the row lock.");
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    release();
    await writer;
    return correcting;
  }

  it("classifies a Settlement committed while the update waited as transfer.settled", async () => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
    const member = await buildMemberProfile(ctx.organizationId);
    const posted = correction(transfer, { title: "Składka 2026" });

    const result = await correctDuring(transfer.id, posted, (tx) =>
      tx.allocation.create({
        data: {
          organizationId: ctx.organizationId,
          transferId: transfer.id,
          memberId: member.id,
          duesYear: 2026,
          amountMinor: 12_000n,
          currency: "PLN",
          rateMinor: 12_000n,
        },
      }),
    );

    expect(result).toEqual({ ok: false, error: "transfer.settled" });
    expect(await rowOf(transfer.id)).toMatchObject({ title: "Skladka 2026", version: 2 });
  });

  it("classifies a deletion committed while the update waited as transfer.not_found", async () => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
    const posted = correction(transfer, { title: "Składka 2026" });

    const result = await correctDuring(transfer.id, posted, (tx) =>
      tx.transfer.delete({ where: { id: transfer.id } }),
    );

    expect(result).toEqual({ ok: false, error: "transfer.not_found" });
    expect(await db.transfer.count({ where: { id: transfer.id } })).toBe(0);
  });

  it("refuses a Transfer changed since the form loaded (transfer.stale)", async () => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
    const posted = correction(transfer, { title: "Składka 2026" });
    // Another Operator's correction moved the version on.
    await db.transfer.update({ where: { id: transfer.id }, data: { version: 2, title: "Inny" } });

    await expectNothingWritten(() => correctTransferAction(posted), {
      ok: false,
      error: "transfer.stale",
    });
    expect(await rowOf(transfer.id)).toMatchObject({ title: "Inny", version: 2 });
  });

  it("refuses a Transfer deleted since the form loaded (Already deleted)", async () => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
    const posted = correction(transfer);
    await db.transfer.delete({ where: { id: transfer.id } });

    await expectNothingWritten(() => correctTransferAction(posted), {
      ok: false,
      error: "transfer.not_found",
    });
  });

  it.each([
    ["an unknown id", "unknown"],
    ["a Transfer of another Organization", "B"],
  ])("answers %s with transfer.not_found and writes nothing", async (_, kind) => {
    const ofB = await buildTransfer(orgB, { sender: "B-Obca", title: "B-Składka" });
    const id = kind === "B" ? ofB.id : randomUUID();

    await expectNothingWritten(() => correctTransferAction(correction({ id })), {
      ok: false,
      error: "transfer.not_found",
    });
  });
});

describe("a failed correction (E12)", () => {
  it("rolls back, answers transfer.correct_failed and logs no Sender, title or amount", async () => {
    const transfer = await buildTransfer(ctx.organizationId, ORIGINAL);
    const sender = "Zofia Unikalna-Nadawczyni";
    const title = "Tytuł-Znacznik-7731";
    // A database failure whose message quotes the row; no seam in production code.
    await db.$executeRawUnsafe(`
      CREATE FUNCTION fail_transfer_update() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'Failing row contains (%, %, %)', NEW.sender, NEW.title, NEW.amount_minor; END;
      $$ LANGUAGE plpgsql`);
    await db.$executeRawUnsafe(
      "CREATE TRIGGER fail_transfer_update BEFORE UPDATE ON transfers FOR EACH ROW EXECUTE FUNCTION fail_transfer_update()",
    );
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const before = await snapshotDatabase();

      const result = await correctTransferAction(
        correction(transfer, { sender, title, amount: "777,77" }),
      );

      expect(result).toEqual({ ok: false, error: "transfer.correct_failed" });
      expect(await snapshotDatabase()).toEqual(before);
      expect(logged.mock.calls).toEqual([
        [
          {
            event: "transfer.correct_failed",
            action: "correctTransferAction",
            error: expect.objectContaining({ name: expect.any(String) }),
          },
        ],
      ]);
      const serialized = stableJson([logged.mock.calls, result]);
      for (const secret of [sender, title, "77777", "777,77", "Failing row"]) {
        expect(serialized).not.toContain(secret);
      }
    } finally {
      await db.$executeRawUnsafe("DROP TRIGGER fail_transfer_update ON transfers");
      await db.$executeRawUnsafe("DROP FUNCTION fail_transfer_update()");
    }
  });
});
