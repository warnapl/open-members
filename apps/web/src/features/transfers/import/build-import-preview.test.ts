import {
  calendarDateFromIso,
  currencyFromCode,
  moneyFromMinorUnits,
  transferMatchKey,
  type CalendarDate,
} from "@open-members/core";
import { describe, expect, it } from "vitest";
import { bankExportText, utf8Bytes } from "../../../../tests/support/bank-exports";
import { mapExportRow } from "./map-export-row";
import { buildImportPreview, offeredDateRange, type MappedRecord } from "./preview";
import { readBankExport } from "./read-bank-export";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
}

const PLN = unwrap(currencyFromCode("PLN"));
const TODAY: CalendarDate = unwrap(calendarDateFromIso("2026-11-25"));

function mapText(text: string): { mapped: MappedRecord[]; operationCount: number } {
  const { columns, records } = unwrap(readBankExport(utf8Bytes(text)));
  return {
    mapped: records.map(({ line, fields }) => ({
      line,
      row: mapExportRow(fields, columns, PLN, TODAY),
    })),
    operationCount: records.length,
  };
}

const HEADER = '"Data księgowania","Kwota","Waluta","Dane kontrahenta","Tytuł operacji"';

describe("buildImportPreview", () => {
  const { mapped, operationCount } = mapText(bankExportText("operations-12.csv"));

  it("offers the 8 importable operations of 12, in file order, and counts the rest", () => {
    const preview = buildImportPreview(mapped, operationCount, PLN, new Set());

    expect(preview.operationCount).toBe(12);
    expect(preview.currency).toBe("PLN");
    expect(preview.leftOut).toEqual({ outgoing: 2, other_currency: 1, no_title: 1 });
    expect(preview.rows.map((row) => [row.line, row.sender, row.amountMinor])).toEqual([
      [5, "ANNA WIŚNIEWSKA", 12_000],
      [6, "JAN KOWALSKI", 24_000],
      [7, "FUNDACJA KACZY STAW", 5_000],
      [9, "EWA NOWAK", 12_000],
      [10, "PIOTR ZIELIŃSKI", 12_000],
      [14, "MAREK LEWANDOWSKI", 12_000],
      [15, "ZOFIA KAMIŃSKA", 6_000],
      [16, "TOMASZ WIŚNIEWSKI", 12_000],
    ]);
    expect(preview.rows.every((row) => !row.possibleDuplicate)).toBe(true);
  });

  it("never returns the address part, the account number or other columns (D22)", () => {
    const serialized = JSON.stringify(buildImportPreview(mapped, operationCount, PLN, new Set()));

    for (const fragment of ["UL.", "00-001", "WARSZAWA", "PL00", "Saldo", "1 950,00"]) {
      expect(serialized).not.toContain(fragment);
    }
  });

  it("marks a row whose key is in the register's set (D28)", () => {
    const existing = new Set([
      transferMatchKey({
        transferDate: unwrap(calendarDateFromIso("2026-11-20")),
        amount: unwrap(moneyFromMinorUnits(12_000)),
        currency: PLN,
        sender: "Anna Wiśniewska",
        title: "Składka  2027 a. wiśniewska",
      }),
    ]);

    const preview = buildImportPreview(mapped, operationCount, PLN, existing);

    expect(preview.rows.filter((row) => row.possibleDuplicate).map((row) => row.line)).toEqual([5]);
  });

  it("leaves two identical rows of one export unmarked (Q3)", () => {
    const row = '"2026-11-20","120,00","PLN","ANNA|UL. KACZA 1","Składka"';
    const twins = mapText([HEADER, row, row].join("\n"));

    const preview = buildImportPreview(twins.mapped, twins.operationCount, PLN, new Set());

    expect(preview.rows.map((offered) => offered.possibleDuplicate)).toEqual([false, false]);
  });

  it("marks every row matching one key", () => {
    const row = '"2026-11-20","120,00","PLN","ANNA|UL. KACZA 1","Składka"';
    const twins = mapText([HEADER, row, row].join("\n"));
    const [first] = twins.mapped;
    if (!first?.row.ok) throw new Error("The row should be offered.");

    const preview = buildImportPreview(
      twins.mapped,
      twins.operationCount,
      PLN,
      new Set([transferMatchKey(first.row.value)]),
    );

    expect(preview.rows.map((offered) => offered.possibleDuplicate)).toEqual([true, true]);
  });
});

describe("an export in the bank's real layout (owner's sample, PR #65)", () => {
  it.each([
    ["LF", bankExportText("bank-layout-dashed-dates.csv")],
    ["CRLF", bankExportText("bank-layout-dashed-dates.csv").replaceAll("\n", "\r\n")],
  ])("offers the 4 incoming transfers with dashed dates and counts 3 outgoing (%s)", (_, text) => {
    const { mapped, operationCount } = mapText(text);

    const preview = buildImportPreview(mapped, operationCount, PLN, new Set());

    expect(preview.operationCount).toBe(7);
    expect(preview.leftOut).toEqual({ outgoing: 3 });
    expect(
      preview.rows.map((row) => [row.transferDate, row.amountMinor, row.sender, row.title]),
    ).toEqual([
      ["2026-10-28", 30_000, "Jan Przykładowy", "cele statutowe"],
      ["2026-10-28", 129_000, "Fundacja Przykładowa", "Darowizna"],
      ["2026-10-27", 24_000, "Anna Przykładowa", "SKŁADKA CZŁONKOWSKA 2026 I 2027 ROK"],
      ["2026-10-26", 12_000, "Piotr Przykładowy", "SKLADKA CZŁONKOSTWA 2027"],
    ]);
  });
});

describe("offeredDateRange", () => {
  it("spans the offered rows only", () => {
    const { mapped } = mapText(bankExportText("operations-12.csv"));

    expect(offeredDateRange(mapped)).toEqual({ from: "2026-11-05", to: "2026-11-20" });
  });

  it("is null when no row is offered", () => {
    const { mapped } = mapText(`${HEADER}\n"2026-11-20","-5,00","PLN","A","B"`);

    expect(offeredDateRange(mapped)).toBeNull();
  });
});
