// Import-csv spec: the import at the action boundary (AC2, AC3; D27, D28, Q5, Q6) and the
// safe failure path. The authorization matrix covers who may call it (AC8).
import * as core from "@open-members/core";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  importTransfersAction,
  previewTransferImportAction,
} from "@/features/transfers/import/actions";
import { transferImportErrorMessage } from "@/features/transfers/import/messages";
import type { ImportPreview, ImportPreviewRow } from "@/features/transfers/import/preview";
import { todayInWarsaw } from "@/features/transfers/dates";
import { listTransfers } from "@/features/transfers/queries";
import { db } from "@/server/db";
import { requirePermission } from "@/server/guards";
import type { ActionResult } from "@/server/action-wrappers";
import type { OrgContext } from "@/server/org-context";
import { bankExportText, csvFile, utf8Bytes } from "../support/bank-exports";
import { encode, snapshotDatabase, stableJson, type Encoding } from "./authorization/probes";
import { buildConfiguredOrganization, buildMember } from "./builders/organizations";
import { redirectTarget, testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

// A seam for the failed-save test: the real rule unless a test overrides one call.
vi.mock("@open-members/core", async (importOriginal) => {
  const actual = await importOriginal<typeof core>();
  return { ...actual, newTransfer: vi.fn(actual.newTransfer) };
});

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
  ctx = await requirePermission("transfers.import");
});

afterAll(async () => {
  await db.$disconnect();
});

/** The fixture's preview, as the import page holds it. */
async function previewOfFixture(): Promise<ImportPreview> {
  const form = new FormData();
  form.set("file", csvFile(utf8Bytes(bankExportText("operations-12.csv"))));
  const result = await previewTransferImportAction(form);
  if (!result.ok) throw new Error(stableJson(result));
  return result.data as ImportPreview;
}

/** The `rows` field the import page sends for the ticked rows. */
function rowsField(rows: readonly ImportPreviewRow[]): string {
  return JSON.stringify(
    rows.map((row) => ({
      transferDate: row.transferDate,
      amountMinor: String(row.amountMinor),
      sender: row.sender,
      title: row.title,
    })),
  );
}

/** A date in Europe/Warsaw `days` from today. */
function warsawDay(days: number): string {
  return todayInWarsaw(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

async function savedRows() {
  return db.transfer.findMany({
    orderBy: { transferDate: "desc" },
    select: {
      organizationId: true,
      transferDate: true,
      amountMinor: true,
      currency: true,
      sender: true,
      title: true,
      version: true,
    },
  });
}

describe("importing ticked rows (AC2, D27, Q5)", () => {
  it.each<Encoding>(["FormData", "object"])(
    "saves exactly 4 of 8 offered rows from %s input, unsettled, and opens the register",
    async (encoding) => {
      const preview = await previewOfFixture();
      const ticked = [0, 2, 4, 7].map((index) => preview.rows[index]!);

      const target = await redirectTarget(
        importTransfersAction(encode({ rows: rowsField(ticked) }, encoding)),
      );

      expect(target).toBe("/backoffice/transfers?imported=4");
      expect(await savedRows()).toEqual(
        ticked.map((row) => ({
          organizationId: ctx.organizationId,
          transferDate: new Date(`${row.transferDate}T00:00:00.000Z`),
          amountMinor: BigInt(row.amountMinor),
          currency: "PLN",
          sender: row.sender,
          title: row.title,
          version: 1,
        })),
      );
      const register = await listTransfers(ctx, { page: 1 });
      expect(register).toMatchObject({ total: 4, unsettledTotal: 4 });
      expect(register.rows.every((row) => !row.settled)).toBe(true);
      expect(await db.allocation.count()).toBe(0);
    },
  );

  it("imports a row marked as a possible duplicate (D28)", async () => {
    const first = (await previewOfFixture()).rows.slice(0, 1);
    await redirectTarget(importTransfersAction({ rows: rowsField(first) }));

    const again = await previewOfFixture();
    expect(again.rows[0]?.possibleDuplicate).toBe(true);
    const target = await redirectTarget(
      importTransfersAction({ rows: rowsField([again.rows[0]!]) }),
    );

    expect(target).toBe("/backoffice/transfers?imported=1");
    expect(await db.transfer.count()).toBe(2);
  });

  it("takes the Organization's currency and ignores extra keys in a row (E14)", async () => {
    const rows = JSON.stringify([
      {
        transferDate: "2026-11-20",
        amountMinor: "3000",
        sender: " Hans ",
        title: " Beitrag ",
        currency: "EUR",
        organizationId: "0195f1a0-0000-7000-8000-000000000000",
      },
    ]);

    await redirectTarget(importTransfersAction({ rows }));

    expect(await savedRows()).toEqual([
      {
        organizationId: ctx.organizationId,
        transferDate: new Date("2026-11-20T00:00:00.000Z"),
        amountMinor: 3_000n,
        currency: "PLN",
        sender: "Hans",
        title: "Beitrag",
        version: 1,
      },
    ]);
  });
});

describe("a refused import saves nothing", () => {
  const valid = {
    transferDate: "2026-11-20",
    amountMinor: "12000",
    sender: "ANNA WIŚNIEWSKA",
    title: "Składka 2027",
  };

  it.each([
    ["a date after today", { transferDate: warsawDay(1) }],
    ["a zero amount", { amountMinor: "0" }],
    ["an amount above the safe-integer limit", { amountMinor: "9007199254740992" }],
    ["an invalid date", { transferDate: "2026-02-29" }],
    ["an empty Sender", { sender: "  " }],
    ["a title of 141 letters", { title: "a".repeat(141) }],
    ["a control character in the title", { title: "Składka\u00002027" }],
  ])("refuses the whole request when one row has %s (Q6)", async (_, change) => {
    const before = await snapshotDatabase();

    const result = await importTransfersAction({
      rows: JSON.stringify([valid, { ...valid, ...change }]),
    });

    expect(result).toEqual({ ok: false, error: "transfer_import.rows_invalid" });
    expect(transferImportErrorMessage("transfer_import.rows_invalid")).toBe(
      "Zaznaczone przelewy nie spełniają zasad rejestru. Wczytaj plik ponownie.",
    );
    expect(await snapshotDatabase()).toEqual(before);
  });

  it.each([
    ["an empty selection", "[]", "Zaznacz co najmniej jeden przelew do importu."],
    [
      "unparseable JSON",
      "[{",
      "Nie udało się odczytać zaznaczonych przelewów. Wczytaj plik ponownie.",
    ],
    [
      "a wrong shape",
      JSON.stringify([{ ...valid, amountMinor: 12000 }]),
      "Nie udało się odczytać zaznaczonych przelewów. Wczytaj plik ponownie.",
    ],
    [
      "a negative amount",
      JSON.stringify([{ ...valid, amountMinor: "-1" }]),
      "Nie udało się odczytać zaznaczonych przelewów. Wczytaj plik ponownie.",
    ],
    [
      "1001 rows (E15)",
      JSON.stringify(Array<typeof valid>(1001).fill(valid)),
      "Nie udało się odczytać zaznaczonych przelewów. Wczytaj plik ponownie.",
    ],
  ])("refuses %s with a form error", async (_, rows, message) => {
    const before = await snapshotDatabase();

    expect(await importTransfersAction({ rows })).toEqual({
      ok: false,
      formErrors: [message],
      fieldErrors: {},
    });
    expect(await snapshotDatabase()).toEqual(before);
  });
});

describe("a failed save", () => {
  it("saves no row when the database refuses one, and logs no Sender or title", async () => {
    const sender = "Zofia Unikalna-Nadawczyni";
    const title = "Tytuł-Znacznik-7731";
    // The real rules pass every row; the seam then makes the third one break the amount's
    // CHECK, whose PostgreSQL message quotes the failing row.
    const actual = await vi.importActual<typeof core>("@open-members/core");
    const real = (input: Parameters<typeof core.newTransfer>[0], today: core.CalendarDate) =>
      actual.newTransfer(input, today);
    vi.mocked(core.newTransfer)
      .mockImplementationOnce(real)
      .mockImplementationOnce(real)
      .mockImplementationOnce((input, today) => {
        const checked = actual.newTransfer(input, today);
        return checked.ok ? core.ok({ ...checked.value, amount: core.ZERO }) : checked;
      });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const before = await snapshotDatabase();
    const rows = JSON.stringify([
      { transferDate: "2026-11-20", amountMinor: "12000", sender, title },
      { transferDate: "2026-11-19", amountMinor: "6000", sender, title },
      { transferDate: "2026-11-18", amountMinor: "3000", sender, title },
    ]);

    const result: ActionResult<never> = await importTransfersAction({ rows });

    expect(result).toEqual({ ok: false, error: "transfer_import.save_failed" });
    expect(await snapshotDatabase()).toEqual(before);
    expect(logged.mock.calls).toEqual([
      [
        {
          event: "transfer_import.save_failed",
          action: "importTransfersAction",
          error: expect.objectContaining({ name: expect.any(String) }),
          rowCount: 3,
        },
      ],
    ]);
    const serialized = stableJson([logged.mock.calls, result]);
    for (const secret of [sender, title, "Failing row", "transfers_amount"]) {
      expect(serialized).not.toContain(secret);
    }
  });
});
