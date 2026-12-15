// Add-transfer spec: AC1, AC2 and AC3 stage 1 at the action boundary, and the safe failure
// path (E13). The authorization matrix covers who may call the action (AC5). Settle-transfer
// spec: „Zapisz i rozlicz” saves the same way and opens the settle screen (section 4, D16).
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTransferAction, createTransferAndSettleAction } from "@/features/transfers/actions";
import { todayInWarsaw } from "@/features/transfers/dates";
import { listTransfers } from "@/features/transfers/queries";
import { db } from "@/server/db";
import { requirePermission } from "@/server/guards";
import type { OrgContext } from "@/server/org-context";
import { encode, snapshotDatabase, stableJson, type Encoding } from "./authorization/probes";
import { buildConfiguredOrganization, buildMember } from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";
import { redirectTarget, testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

// Synthetic values only (engineering standards, principle 5).
const valid = {
  transferDate: "2026-11-20",
  amount: "240,00",
  sender: "Ewa Nowak",
  title: "Składka 2027 Ewa i Kuba",
};

let ctx: OrgContext;

beforeEach(async () => {
  testRequest.reset();
  vi.restoreAllMocks();
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, sessions, accounts, verifications, users, organizations",
  );
  const org = await buildConfiguredOrganization();
  const operator = await buildMember(org.id, { role: "operator" });
  await signInAs(operator.user.email, operator.password);
  ctx = await requirePermission("transfers.create");
});

afterAll(async () => {
  await db.$disconnect();
});

/** A date in Europe/Warsaw `days` from today. */
function warsawDay(days: number): string {
  return todayInWarsaw(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

async function savedRows() {
  return db.transfer.findMany({ orderBy: { createdAt: "asc" } });
}

describe("a valid Transfer (AC1, AC3 stage 1)", () => {
  it.each<Encoding>(["object", "FormData"])(
    "is saved from %s input and the register opens on it",
    async (encoding) => {
      const target = await redirectTarget(createTransferAction(encode(valid, encoding)));

      const [row, ...others] = await savedRows();
      expect(others).toEqual([]);
      expect(target).toBe(`/backoffice/transfers?saved=${row?.id}`);
      expect(row).toMatchObject({
        organizationId: ctx.organizationId,
        transferDate: new Date("2026-11-20T00:00:00.000Z"),
        amountMinor: 24_000n,
        currency: "PLN",
        sender: "Ewa Nowak",
        title: "Składka 2027 Ewa i Kuba",
        version: 1,
      });

      const page = await listTransfers(ctx, { page: 1, savedId: row?.id });
      expect(page).toMatchObject({ page: 1, savedId: row?.id, total: 1, unsettledTotal: 1 });
      expect(page.rows).toEqual([
        {
          id: row?.id,
          transferDate: "2026-11-20",
          amountMinor: 24_000,
          currency: "PLN",
          sender: "Ewa Nowak",
          title: "Składka 2027 Ewa i Kuba",
          settled: false,
        },
      ]);
    },
  );

  it("lists the new Transfer first when it has the latest date", async () => {
    await buildTransfer(ctx.organizationId, { transferDate: "2026-11-01" });
    await buildTransfer(ctx.organizationId, { transferDate: "2026-11-21" });

    const target = await redirectTarget(
      createTransferAction({ ...valid, transferDate: warsawDay(0) }),
    );

    const page = await listTransfers(ctx, { page: 1 });
    expect(target).toBe(`/backoffice/transfers?saved=${page.rows[0]?.id}`);
    expect(page.rows.map((row) => row.settled)).toEqual([false, false, false]);
  });

  it.each([
    ["0,01", 1n],
    ["90071992547409,91", 9_007_199_254_740_991n],
    ["1 234,50", 123_450n],
  ])("saves the amount %j exactly", async (amount, expected) => {
    await redirectTarget(createTransferAction({ ...valid, amount }));

    expect((await savedRows()).map((row) => row.amountMinor)).toEqual([expected]);
  });

  it("saves a padded 140-code-point Sender and title trimmed", async () => {
    const title = "😀".repeat(140);
    const sender = "ż".repeat(140);

    await redirectTarget(
      createTransferAction({ ...valid, sender: ` ${sender} `, title: `  ${title}  ` }),
    );

    expect(await savedRows()).toMatchObject([{ sender, title }]);
  });
});

describe("invalid input (AC2)", () => {
  it.each([
    ["a missing date", { transferDate: "" }, "transferDate", "Podaj datę przelewu."],
    [
      "a future date",
      { transferDate: warsawDay(2) },
      "transferDate",
      "Data przelewu nie może być późniejsza niż dzisiaj.",
    ],
    ["the amount 0", { amount: "0" }, "amount", "Kwota musi być większa od zera."],
    ["the amount -5", { amount: "-5" }, "amount", "Kwota musi być większa od zera."],
    ["the amount abc", { amount: "abc" }, "amount", "Podaj kwotę, np. 120 lub 120,50."],
    [
      "the amount 120,505",
      { amount: "120,505" },
      "amount",
      "Kwota ma za dużo miejsc po przecinku.",
    ],
    ["too large an amount", { amount: "90071992547409,92" }, "amount", "Kwota jest za duża."],
    ["an empty Sender", { sender: "  " }, "sender", "Podaj nadawcę przelewu."],
    ["an empty title", { title: "  " }, "title", "Podaj tytuł przelewu."],
  ])("refuses %s, under its field, and saves nothing", async (_, change, field, message) => {
    const before = await snapshotDatabase();

    const result = await createTransferAction({ ...valid, ...change });

    expect(result).toEqual({ ok: false, formErrors: [], fieldErrors: { [field]: [message] } });
    expect(await snapshotDatabase()).toEqual(before);
  });
});

describe("a failed save (E13)", () => {
  it("answers transfer.save_failed and logs no Sender, title or database message", async () => {
    const sender = "Zofia Unikalna-Nadawczyni";
    const title = "Tytuł-Znacznik-7731";
    const failure = Object.assign(
      new Error(`Failing row contains (${sender}, ${title})`, {
        cause: new Error(`detail: ${title}`),
      }),
      { name: "PrismaClientKnownRequestError", code: "P2004", meta: { sender, title } },
    );
    vi.spyOn(db.transfer, "create").mockRejectedValue(failure);
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await createTransferAction({ ...valid, sender, title });

    expect(result).toEqual({ ok: false, error: "transfer.save_failed" });
    vi.restoreAllMocks();
    expect(await savedRows()).toEqual([]);
    expect(logged.mock.calls).toEqual([
      [
        {
          event: "transfer.save_failed",
          action: "createTransferAction",
          error: { name: "PrismaClientKnownRequestError", code: "P2004" },
        },
      ],
    ]);
    const serialized = stableJson([logged.mock.calls, result]);
    for (const secret of [sender, title, "Failing row"]) {
      expect(serialized).not.toContain(secret);
    }
  });
});

describe("„Zapisz i rozlicz” (settle-transfer spec, D12, D16)", () => {
  it.each<Encoding>(["object", "FormData"])(
    "saves the Transfer unsettled from %s input and opens its settle screen",
    async (encoding) => {
      const target = await redirectTarget(createTransferAndSettleAction(encode(valid, encoding)));

      const [row, ...others] = await savedRows();
      expect(others).toEqual([]);
      expect(target).toBe(`/backoffice/transfers/${row?.id}/settle?from=new`);
      expect(row).toMatchObject({
        organizationId: ctx.organizationId,
        amountMinor: 24_000n,
        sender: "Ewa Nowak",
        title: "Składka 2027 Ewa i Kuba",
        version: 1,
      });
      expect(await listTransfers(ctx, { page: 1 })).toMatchObject({ unsettledTotal: 1 });
    },
  );

  it("refuses invalid input exactly as „Zapisz przelew” does and saves nothing", async () => {
    const input = { ...valid, amount: "0", sender: " " };

    const settleResult = await createTransferAndSettleAction(input);

    expect(settleResult).toEqual(await createTransferAction(input));
    expect(settleResult).toMatchObject({ ok: false, fieldErrors: { amount: expect.any(Array) } });
    expect(await savedRows()).toEqual([]);
  });

  it("answers transfer.save_failed and logs only its own action name", async () => {
    vi.spyOn(db.transfer, "create").mockRejectedValue(
      Object.assign(new Error("Ewa"), { code: "P2000" }),
    );
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await createTransferAndSettleAction(valid)).toEqual({
      ok: false,
      error: "transfer.save_failed",
    });
    expect(logged.mock.calls).toEqual([
      [
        {
          event: "transfer.save_failed",
          action: "createTransferAndSettleAction",
          error: { name: "Error", code: "P2000" },
        },
      ],
    ]);
  });
});
