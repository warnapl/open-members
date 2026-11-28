// Import-csv spec: the preview at the action boundary (AC1, AC3, AC4, AC7; D19, D22, D28,
// Q1–Q3). The authorization matrix covers who may call it (AC8).
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { previewTransferImportAction } from "@/features/transfers/import/actions";
import type { ImportPreview } from "@/features/transfers/import/preview";
import { db } from "@/server/db";
import type { ActionResult } from "@/server/action-wrappers";
import { bankExportText, csvFile, utf8Bytes, windows1250Bytes } from "../support/bank-exports";
import { encode, snapshotDatabase, stableJson, type Encoding } from "./authorization/probes";
import {
  buildConfiguredOrganization,
  buildMember,
  buildOrganization,
} from "./builders/organizations";
import { buildAllocation } from "./builders/allocations";
import { buildTransfer } from "./builders/transfers";
import { testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

let organizationId: string;

beforeEach(async () => {
  testRequest.reset();
  vi.restoreAllMocks();
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, sessions, accounts, verifications, users, organizations",
  );
  const org = await buildConfiguredOrganization();
  organizationId = org.id;
  const operator = await buildMember(org.id, { role: "operator" });
  await signInAs(operator.user.email, operator.password);
});

afterAll(async () => {
  await db.$disconnect();
});

const HEADER = '"Data księgowania","Kwota","Waluta","Dane kontrahenta","Tytuł operacji"';

function preview(bytes: Uint8Array, encoding: Encoding = "FormData") {
  return previewTransferImportAction(encode({ file: csvFile(bytes) }, encoding));
}

function data(result: ActionResult<ImportPreview>): ImportPreview {
  if (!result.ok) throw new Error(stableJson(result));
  return result.data;
}

describe("a bank export (AC1)", () => {
  it.each<[string, Uint8Array, Encoding]>([
    ["UTF-8 FormData", utf8Bytes(bankExportText("operations-12.csv")), "FormData"],
    ["a Windows-1250 object", windows1250Bytes(bankExportText("operations-12.csv")), "object"],
  ])("returns the offered rows from %s and saves nothing", async (_, bytes, encoding) => {
    const before = await snapshotDatabase();

    const result = data(await preview(bytes, encoding));

    expect(await snapshotDatabase()).toEqual(before);
    expect(result.operationCount).toBe(12);
    expect(result.leftOut).toEqual({ outgoing: 2, other_currency: 1, no_title: 1 });
    expect(result.rows).toHaveLength(8);
    expect(result.rows[1]).toEqual({
      line: 6,
      transferDate: "2026-11-19",
      amountMinor: 24_000,
      sender: "JAN KOWALSKI",
      title: "Składka 2027, Jan i Ola Kowalscy",
      possibleDuplicate: false,
    });
  });

  it("never returns an address, an account number or another column (AC4, D22)", async () => {
    const serialized = stableJson(await preview(utf8Bytes(bankExportText("operations-12.csv"))));

    for (const fragment of ["UL.", "00-001", "WARSZAWA", "PL00", "1 950,00", "TEICHSTRASSE"]) {
      expect(serialized).not.toContain(fragment);
    }
  });
});

describe("a file that is not a usable export (AC7)", () => {
  it.each([
    [
      "missing columns",
      utf8Bytes(bankExportText("missing-columns.csv")),
      "W pliku brakuje kolumn: Dane kontrahenta, Tytuł operacji. Sprawdź, czy to eksport operacji z banku.",
    ],
    [
      "a binary file",
      new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x00, 0x81, 0xff, 0x22, 0x0a, 0x22]),
      "To nie jest eksport operacji z banku w formacie CSV. Pobierz z banku eksport operacji w formacie CSV.",
    ],
    [
      "no operations",
      utf8Bytes(bankExportText("header-only.csv")),
      "Plik nie zawiera żadnych operacji.",
    ],
  ])("refuses %s under the file field and saves nothing", async (_, bytes, message) => {
    const before = await snapshotDatabase();

    expect(await preview(bytes)).toEqual({
      ok: false,
      formErrors: [],
      fieldErrors: { file: [message] },
    });
    expect(await snapshotDatabase()).toEqual(before);
  });

  it("refuses a file over 1 000 000 bytes", async () => {
    const big = utf8Bytes(`${HEADER}\n${"x".repeat(1_000_000)}`);

    expect(await preview(big)).toEqual({
      ok: false,
      formErrors: [],
      fieldErrors: {
        file: ["Plik jest za duży (najwyżej 1 MB). Wyeksportuj z banku krótszy okres."],
      },
    });
  });

  it.each([
    ["no file entry", new FormData()],
    [
      "the browser's empty file",
      (() => {
        const form = new FormData();
        form.set("file", new File([], ""));
        return form;
      })(),
    ],
  ])("asks for a file when there is %s", async (_, form) => {
    expect(await previewTransferImportAction(form)).toEqual({
      ok: false,
      formErrors: [],
      fieldErrors: { file: ["Wybierz plik CSV z wyciągiem."] },
    });
  });

  it("refuses text in place of a file", async () => {
    const form = new FormData();
    form.set("file", "wyciag.csv");

    expect(await previewTransferImportAction(form)).toEqual({
      ok: false,
      formErrors: [],
      fieldErrors: { file: ["Nieprawidłowa wartość pola."] },
    });
  });
});

describe("the duplicate mark (AC3, D28)", () => {
  const exportText = [
    HEADER,
    '"2026-11-20","120,00","PLN","ANNA WIŚNIEWSKA|UL. KACZA 1","Składka  2027 A. Wiśniewska"',
    '"2026-11-20","120,00","PLN","ANNA WIŚNIEWSKA|UL. KACZA 1","Składka  2027 A. Wiśniewska"',
    '"2026-11-21","50,00","PLN","JAN NOWAK","skladka 2026"',
  ].join("\n");

  async function marks(): Promise<boolean[]> {
    return data(await preview(utf8Bytes(exportText))).rows.map((row) => row.possibleDuplicate);
  }

  it("leaves identical rows of one export unmarked when the register has none (Q3)", async () => {
    expect(await marks()).toEqual([false, false, false]);
  });

  it("marks every row matching a Transfer of the Organization, ignoring case and spaces", async () => {
    await buildTransfer(organizationId, {
      transferDate: "2026-11-20",
      amountMinor: 12_000,
      sender: "Anna Wiśniewska",
      title: "Składka 2027 A. Wiśniewska",
    });

    expect(await marks()).toEqual([true, true, false]);
  });

  it("compares Polish letters as written (Q2)", async () => {
    await buildTransfer(organizationId, {
      transferDate: "2026-11-21",
      amountMinor: 5_000,
      sender: "Jan Nowak",
      title: "Składka 2026",
    });

    expect(await marks()).toEqual([false, false, false]);
  });

  it("marks a row matching a settled Transfer the same way", async () => {
    const operator = await db.memberProfile.findFirstOrThrow({ where: { organizationId } });
    const transfer = await buildTransfer(organizationId, {
      transferDate: "2026-11-20",
      amountMinor: 12_000,
      sender: "ANNA WIŚNIEWSKA",
      title: "Składka 2027 A. Wiśniewska",
    });
    await buildAllocation(organizationId, {
      transferId: transfer.id,
      memberId: operator.id,
      duesYear: 2027,
    });

    expect(await marks()).toEqual([true, true, false]);
  });

  it("ignores another Organization's identical Transfer", async () => {
    const other = await buildOrganization();
    await buildTransfer(other.id, {
      transferDate: "2026-11-20",
      amountMinor: 12_000,
      sender: "ANNA WIŚNIEWSKA",
      title: "Składka 2027 A. Wiśniewska",
    });

    expect(await marks()).toEqual([false, false, false]);
  });

  it("ignores a Transfer dated outside the export's offered rows", async () => {
    await buildTransfer(organizationId, {
      transferDate: "2026-11-22",
      amountMinor: 12_000,
      sender: "ANNA WIŚNIEWSKA",
      title: "Składka 2027 A. Wiśniewska",
    });

    expect(await marks()).toEqual([false, false, false]);
  });

  it("runs no key query when no row is offered", async () => {
    const findMany = vi.spyOn(db.transfer, "findMany");

    const result = data(await preview(utf8Bytes(`${HEADER}\n"2026-11-20","-5,00","PLN","A","B"`)));

    expect(result).toEqual({
      operationCount: 1,
      currency: "PLN",
      rows: [],
      leftOut: { outgoing: 1 },
    });
    expect(findMany).not.toHaveBeenCalled();
  });
});
