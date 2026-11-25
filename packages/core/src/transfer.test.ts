import { describe, expect, it } from "vitest";
import { calendarDateFromIso, type CalendarDate } from "./calendar-date.ts";
import { currencyFromCode, type CurrencyCode } from "./currency.ts";
import { moneyFromMinorUnits, type Money } from "./money.ts";
import { newTransfer, type TransferError } from "./transfer.ts";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
}

const date = (iso: string): CalendarDate => unwrap(calendarDateFromIso(iso));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
const PLN: CurrencyCode = unwrap(currencyFromCode("PLN"));
const TODAY = date("2026-11-24");

// Synthetic values only (engineering standards, principle 5).
const valid = {
  transferDate: date("2026-11-20"),
  amount: money(24_000),
  currency: PLN,
  sender: "Ewa Nowak",
  title: "Składka 2027 Ewa i Kuba",
};

describe("newTransfer", () => {
  it("returns the Transfer to save", () => {
    expect(newTransfer(valid, TODAY)).toEqual({ ok: true, value: valid });
  });

  it("trims the Sender and the title", () => {
    const result = newTransfer({ ...valid, sender: "  Ewa Nowak\t", title: " Składka  " }, TODAY);

    expect(result).toEqual({
      ok: true,
      value: { ...valid, sender: "Ewa Nowak", title: "Składka" },
    });
  });

  it.each([
    ["today", "2026-11-24"],
    ["yesterday", "2026-11-23"],
    ["the earliest date", "1900-01-01"],
  ])("accepts a date of %s", (_, iso) => {
    expect(newTransfer({ ...valid, transferDate: date(iso) }, TODAY).ok).toBe(true);
  });

  it.each([
    ["1 minor unit", 1],
    ["the largest safe integer", Number.MAX_SAFE_INTEGER],
  ])("accepts an amount of %s", (_, minorUnits) => {
    expect(newTransfer({ ...valid, amount: money(minorUnits) }, TODAY).ok).toBe(true);
  });

  it.each([
    ["140 letters", "a".repeat(140)],
    ["140 letters padded with spaces", `  ${"a".repeat(140)}  `],
    ["140 emoji (280 UTF-16 units)", "😀".repeat(140)],
    ["Polish letters and HTML", "Zażółć <b>gęślą</b> jaźń & co"],
  ])("accepts a Sender and a title of %s", (_, text) => {
    const result = newTransfer({ ...valid, sender: text, title: text }, TODAY);

    expect(result).toEqual({
      ok: true,
      value: { ...valid, sender: text.trim(), title: text.trim() },
    });
  });

  it.each<[string, Partial<typeof valid>, TransferError[]]>([
    ["a date after today", { transferDate: date("2026-11-25") }, ["transfer.date_in_future"]],
    ["a zero amount", { amount: money(0) }, ["transfer.amount_not_positive"]],
    ["an empty Sender", { sender: "" }, ["transfer.sender_empty"]],
    ["a Sender of spaces", { sender: "   " }, ["transfer.sender_empty"]],
    ["a Sender of 141 letters", { sender: "a".repeat(141) }, ["transfer.sender_too_long"]],
    ["a Sender of 141 emoji", { sender: "😀".repeat(141) }, ["transfer.sender_too_long"]],
    ["an empty title", { title: "" }, ["transfer.title_empty"]],
    ["a title of spaces", { title: " \t " }, ["transfer.title_empty"]],
    ["a title of 141 letters", { title: "a".repeat(141) }, ["transfer.title_too_long"]],
    ["a title of 141 emoji", { title: "😀".repeat(141) }, ["transfer.title_too_long"]],
  ])("refuses %s", (_, change, errors) => {
    expect(newTransfer({ ...valid, ...change }, TODAY)).toEqual({ ok: false, error: errors });
  });

  it("returns every failed rule together, in field order", () => {
    const result = newTransfer(
      {
        ...valid,
        transferDate: date("2027-01-01"),
        amount: money(0),
        sender: "   ",
        title: "a".repeat(141),
      },
      TODAY,
    );

    expect(result).toEqual({
      ok: false,
      error: [
        "transfer.date_in_future",
        "transfer.amount_not_positive",
        "transfer.sender_empty",
        "transfer.title_too_long",
      ],
    });
  });
});
