import { describe, expect, it } from "vitest";
import {
  bankExportText,
  utf8BomBytes,
  utf8Bytes,
  windows1250Bytes,
} from "../../../../tests/support/bank-exports";
import { DEFAULT_BANK_EXPORT_FORMAT, type BankExportFormat } from "./bank-export-format";
import { readBankExport, type BankExport } from "./read-bank-export";

const HEADER = '"Data księgowania","Kwota","Waluta","Dane kontrahenta","Tytuł operacji"';
const ROW = '"2026-11-20","120,00","PLN","ANNA WIŚNIEWSKA|UL. KACZA 1","Składka 2027"';

function read(text: string, format?: BankExportFormat) {
  return readBankExport(utf8Bytes(text), format);
}

function value(result: ReturnType<typeof readBankExport>): BankExport {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

/** Each operation's five values, by column. */
function operations(result: ReturnType<typeof readBankExport>) {
  const { columns, records } = value(result);
  return records.map(({ fields }) => ({
    transferDate: fields[columns.transferDate],
    amount: fields[columns.amount],
    currency: fields[columns.currency],
    sender: fields[columns.sender],
    title: fields[columns.title],
  }));
}

describe("DEFAULT_BANK_EXPORT_FORMAT", () => {
  it("never uses `|` as the separator, which the Sender cut relies on (Q1)", () => {
    expect(DEFAULT_BANK_EXPORT_FORMAT.delimiter).toBe(",");
    expect(DEFAULT_BANK_EXPORT_FORMAT.delimiter).not.toBe("|");
  });
});

describe("readBankExport", () => {
  const fixture = bankExportText("operations-12.csv");

  it("finds the header after the account details and reads the 12 operations", () => {
    const result = value(read(fixture));

    expect(result.records).toHaveLength(12);
    // Three lines of details, the header on line 4, the first operation on line 5.
    expect(result.records[0]?.line).toBe(5);
    expect(result.records.at(-1)?.line).toBe(16);
    expect(result.columns).toEqual({
      transferDate: 1,
      amount: 5,
      currency: 6,
      sender: 2,
      title: 3,
    });
    expect(operations(read(fixture))[1]).toEqual({
      transferDate: "2026-11-19",
      amount: "240,00",
      currency: "PLN",
      sender: "JAN KOWALSKI|UL. STAWOWA 2|00-002 WARSZAWA",
      title: "Składka 2027, Jan i Ola Kowalscy",
    });
  });

  it.each([
    ["Windows-1250", windows1250Bytes(fixture)],
    ["UTF-8 with a BOM", utf8BomBytes(fixture)],
    ["CRLF line ends", utf8Bytes(fixture.replaceAll("\n", "\r\n"))],
  ])("reads %s the same as UTF-8", (_, bytes) => {
    expect(operations(readBankExport(bytes))).toEqual(operations(read(fixture)));
  });

  it("keeps quoted separators, `|` and line breaks inside a field", () => {
    const text = `${HEADER}\n"2026-11-20","1 234,56","PLN","A, B|C","Linia 1\nLinia 2, cd."`;

    expect(operations(read(text))).toEqual([
      {
        transferDate: "2026-11-20",
        amount: "1 234,56",
        currency: "PLN",
        sender: "A, B|C",
        title: "Linia 1\nLinia 2, cd.",
      },
    ]);
  });

  it("finds the columns in any order, in any case, with spaces and in NFD", () => {
    const header = `"tytuł operacji"," KWOTA ","Inna","waluta","${"Dane kontrahenta".normalize("NFD")}","${"Data księgowania".normalize("NFD").toUpperCase()}"`;
    const result = value(read(`${header}\n"Tytuł","5,00","x","PLN","Nadawca","2026-11-01"`));

    expect(result.columns).toEqual({
      transferDate: 5,
      amount: 1,
      currency: 3,
      sender: 4,
      title: 0,
    });
  });

  it("skips blank lines", () => {
    expect(value(read(`\n${HEADER}\n\n${ROW}\n  \n${ROW}\n`)).records).toHaveLength(2);
  });

  it("finds a header after 19 lines of details, but not after 20", () => {
    const details = (count: number) => Array.from({ length: count }, (_, i) => `"Linia ${i}"`);

    expect(read([...details(19), HEADER, ROW].join("\n")).ok).toBe(true);
    expect(read([...details(20), HEADER, ROW].join("\n"))).toEqual({
      ok: false,
      error: "transfer_import.not_an_export",
    });
  });

  it("refuses a `;`-separated file with the default format, and reads it with a `;` format", () => {
    const text = fixture.replaceAll('","', '";"');
    const semicolon: BankExportFormat = { ...DEFAULT_BANK_EXPORT_FORMAT, delimiter: ";" };

    expect(read(text)).toEqual({ ok: false, error: "transfer_import.not_an_export" });
    expect(operations(read(text, semicolon))).toEqual(operations(read(fixture)));
  });

  it("names the missing columns of the closest header", () => {
    expect(read(bankExportText("missing-columns.csv"))).toEqual({
      ok: false,
      error: "transfer_import.missing_columns",
      missing: ["Dane kontrahenta", "Tytuł operacji"],
    });
  });

  it("refuses a header that names a column twice", () => {
    expect(read(`${HEADER},"Kwota"\n${ROW},"1,00"`)).toEqual({
      ok: false,
      error: "transfer_import.duplicate_column",
      column: "Kwota",
    });
  });

  it.each([
    ["an empty file", ""],
    ["blank lines only", "\n \n"],
    ["text without the columns", "Hello\nworld"],
    ["an unclosed quote", `${HEADER}\n"2026-11-20,"120,00`],
  ])("refuses %s as not an export", (_, text) => {
    expect(read(text)).toEqual({ ok: false, error: "transfer_import.not_an_export" });
  });

  it("refuses binary content such as a PDF", () => {
    const pdf = new Uint8Array([
      ...utf8Bytes("%PDF-1.7\n"),
      0xe2,
      0xe3,
      0xcf,
      0xd3,
      0x0a,
      0x00,
      0x81,
      0x90,
      ...utf8Bytes('\n1 0 obj << /Type /Catalog >> endobj\n"'),
    ]);

    expect(readBankExport(pdf)).toEqual({ ok: false, error: "transfer_import.not_an_export" });
  });

  it("refuses a header without operations", () => {
    expect(read(bankExportText("header-only.csv"))).toEqual({
      ok: false,
      error: "transfer_import.no_operations",
    });
  });

  it("reads 1000 operations and refuses 1001", () => {
    const file = (count: number) => [HEADER, ...Array<string>(count).fill(ROW)].join("\n");

    expect(value(read(file(1000))).records).toHaveLength(1000);
    expect(read(file(1001))).toEqual({ ok: false, error: "transfer_import.too_many_operations" });
  });
});
