import { calendarDateFromIso, currencyFromCode, type CalendarDate } from "@open-members/core";
import { describe, expect, it } from "vitest";
import { mapExportRow, senderName, type LeftOutReason } from "./map-export-row";
import type { ColumnIndexes } from "./read-bank-export";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
}

const PLN = unwrap(currencyFromCode("PLN"));
const TODAY: CalendarDate = unwrap(calendarDateFromIso("2026-11-25"));
const COLUMNS: ColumnIndexes = { transferDate: 0, amount: 1, currency: 2, sender: 3, title: 4 };

// Synthetic values only (engineering standards, principle 5).
interface Row {
  transferDate: string;
  amount: string;
  currency: string;
  sender: string;
  title: string;
}
const valid: Row = {
  transferDate: "2026-11-20",
  amount: "120,00",
  currency: "PLN",
  sender: "ANNA WIŚNIEWSKA|UL. KACZA 1|00-001 WARSZAWA",
  title: "Składka 2027 A. Wiśniewska",
};

function map(change: Partial<Row> = {}) {
  const row = { ...valid, ...change };
  return mapExportRow(
    [row.transferDate, row.amount, row.currency, row.sender, row.title],
    COLUMNS,
    PLN,
    TODAY,
  );
}

function reasonOf(change: Partial<Row>): LeftOutReason | null {
  const result = map(change);
  return result.ok ? null : result.reason;
}

describe("mapExportRow", () => {
  it("maps a row to the Transfer it becomes, with only the Sender's name", () => {
    expect(map()).toEqual({
      ok: true,
      value: {
        transferDate: "2026-11-20",
        amount: 12_000,
        currency: "PLN",
        sender: "ANNA WIŚNIEWSKA",
        title: "Składka 2027 A. Wiśniewska",
      },
    });
  });

  it.each([
    ["120,00", 12_000],
    ["+120,00", 12_000],
    [" 120,00 ", 12_000],
    ["1 234,56", 123_456],
    ["120.00", 12_000],
    ["120", 12_000],
  ])("reads the amount %j (E4)", (amount, minorUnits) => {
    expect(map({ amount })).toMatchObject({ ok: true, value: { amount: minorUnits } });
  });

  it.each([
    ["2026-11-20", "2026-11-20"],
    ["20.11.2026", "2026-11-20"],
    ["20-11-2026", "2026-11-20"],
    ["01-10-2026", "2026-10-01"],
    [" 2026-11-25 ", "2026-11-25"],
  ])("reads the date %j (E5, and the bank's dashed form)", (transferDate, expected) => {
    expect(map({ transferDate })).toMatchObject({ ok: true, value: { transferDate: expected } });
  });

  it.each(["pln", " PLN "])("reads the currency %j as PLN (E6)", (currency) => {
    expect(map({ currency })).toMatchObject({ ok: true, value: { currency: "PLN" } });
  });

  it.each([
    ["ANNA WIŚNIEWSKA|UL. KACZA 1|00-001 WARSZAWA", "ANNA WIŚNIEWSKA"],
    ["ANNA WIŚNIEWSKA | UL. KACZA 1", "ANNA WIŚNIEWSKA"],
    ["FUNDACJA KACZY STAW", "FUNDACJA KACZY STAW"],
    ["JAN  KOWALSKI\tJR\n|ADRES", "JAN KOWALSKI JR"],
  ])("keeps only the name of %j (Q1, E2)", (sender, expected) => {
    expect(map({ sender })).toMatchObject({ ok: true, value: { sender: expected } });
  });

  it("turns line breaks and tabs in the title into single spaces (E3)", () => {
    expect(map({ title: "Składka\r\n2027\t\tA. Wiśniewska" })).toMatchObject({
      ok: true,
      value: { title: "Składka 2027 A. Wiśniewska" },
    });
  });

  it.each<[string, Partial<Row>, LeftOutReason]>([
    ["a negative amount", { amount: "-89,99" }, "outgoing"],
    ["a zero amount", { amount: "0,00" }, "outgoing"],
    ["an amount with three decimals in PLN", { amount: "120,505" }, "unreadable"],
    ["a letter in the amount", { amount: "12O,00" }, "unreadable"],
    ["an empty amount", { amount: "" }, "unreadable"],
    ["an amount above the safe-integer limit (E15)", { amount: "99999999999999999" }, "unreadable"],
    ["mixed date separators", { transferDate: "20-11.2026" }, "unreadable"],
    ["a month-first dashed date", { transferDate: "11-20-2026" }, "unreadable"],
    ["a two-digit year", { transferDate: "20-11-26" }, "unreadable"],
    ["a dashed day that does not exist", { transferDate: "31-11-2026" }, "unreadable"],
    ["a day that does not exist", { transferDate: "2026-02-29" }, "unreadable"],
    ["a date tomorrow", { transferDate: "2026-11-26" }, "future_date"],
    ["an empty currency", { currency: " " }, "unreadable"],
    ["EUR", { currency: "EUR" }, "other_currency"],
    ["no name before `|`", { sender: "|UL. KACZA 1" }, "no_sender"],
    ["an empty Sender", { sender: "  " }, "no_sender"],
    ["a Sender of 141 letters", { sender: "A".repeat(141) }, "sender_too_long"],
    ["an empty title", { title: "" }, "no_title"],
    ["a title of 141 letters", { title: "a".repeat(141) }, "title_too_long"],
    ["NUL in the title", { title: "Składka\u00002027" }, "unreadable"],
    ["a control character in the Sender", { sender: "ANNA\u0007" }, "unreadable"],
  ])("leaves out a row with %s", (_, change, reason) => {
    expect(reasonOf(change)).toBe(reason);
  });

  it("ignores a control character in the dropped address part", () => {
    expect(map({ sender: "ANNA|UL." })).toMatchObject({ ok: true, value: { sender: "ANNA" } });
  });

  it.each<[string, Partial<Row>, LeftOutReason]>([
    ["EUR with an empty title", { currency: "EUR", title: "" }, "other_currency"],
    ["EUR with a negative amount", { currency: "EUR", amount: "-30,00" }, "other_currency"],
    ["EUR with three decimals", { currency: "EUR", amount: "30,505" }, "other_currency"],
    ["EUR with an unreadable date", { currency: "EUR", transferDate: "x" }, "unreadable"],
    ["a negative amount dated tomorrow", { amount: "-5", transferDate: "2026-11-26" }, "outgoing"],
    ["no Sender and no title", { sender: "", title: "" }, "no_sender"],
    ["a future date and no title", { transferDate: "2026-11-30", title: "" }, "future_date"],
  ])("counts a row with %s once, under the first reason", (_, change, reason) => {
    expect(reasonOf(change)).toBe(reason);
  });

  it("leaves out a footer line with fewer fields than the columns (E7)", () => {
    expect(mapExportRow(["Saldo końcowe", "1 104,99"], COLUMNS, PLN, TODAY)).toEqual({
      ok: false,
      reason: "unreadable",
    });
  });

  it("ignores extra trailing fields", () => {
    const fields = [valid.transferDate, valid.amount, valid.currency, valid.sender, valid.title];
    expect(mapExportRow([...fields, "extra"], COLUMNS, PLN, TODAY)).toEqual(map());
  });
});

describe("senderName", () => {
  it.each([
    ["A|B|C", "A"],
    ["|B", ""],
    ["A", "A"],
    ["", ""],
  ])("cuts %j to %j", (field, expected) => {
    expect(senderName(field)).toBe(expected);
  });
});
