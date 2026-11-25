import { describe, expect, it } from "vitest";
import { parseAmountText, toMinorUnits, type ParsedAmount } from "./amount";

function minorUnits(text: string, digits = 2) {
  const parsed = parseAmountText(text);
  if (!parsed.ok) return parsed;
  return toMinorUnits(parsed.value, digits);
}

describe("parseAmountText and toMinorUnits in PLN (E1, E2)", () => {
  it.each([
    ["240,00", 24_000],
    ["120.5", 12_050],
    ["120,5", 12_050],
    ["120", 12_000],
    ["1 234,50", 123_450],
    ["1 234,50", 123_450],
    ["1 234,50", 123_450],
    ["12 345 678", 1_234_567_800],
    ["1234,50", 123_450],
    ["0,01", 1],
    ["0", 0],
    ["0,00", 0],
    ["007", 700],
    ["90071992547409,91", 9_007_199_254_740_991],
    ["90 071 992 547 409,91", 9_007_199_254_740_991],
  ])("reads %j as %s minor units", (text, expected) => {
    expect(minorUnits(text)).toEqual({ ok: true, value: expected });
  });

  it.each([
    "abc",
    "120,50505",
    "1.234,50",
    "1 2,50",
    "12 34,50",
    "1  234",
    "1 234 5",
    "120.",
    ",50",
    "120,",
    "1e3",
    "+5",
    "--5",
    "5-",
    "12,3.4",
    "١٢٠",
    "",
  ])("refuses %j as a format error", (text) => {
    expect(parseAmountText(text)).toEqual({ ok: false, error: "amount.invalid_format" });
  });

  it.each(["-5", "-0", "-1 234,50"])("refuses %j as negative", (text) => {
    expect(parseAmountText(text)).toEqual({ ok: false, error: "money.negative" });
  });

  it.each(["120,505", "120,5000", "0,001"])("refuses %j: more decimals than PLN has", (text) => {
    expect(minorUnits(text)).toEqual({ ok: false, error: "amount.too_many_decimals" });
  });

  it.each(["90071992547409,92", "90071992547410", "99999999999999999999,99"])(
    "refuses %j as too large",
    (text) => {
      expect(minorUnits(text)).toEqual({ ok: false, error: "amount.too_large" });
    },
  );
});

describe("toMinorUnits", () => {
  const amount = (digits: bigint, decimals: number): ParsedAmount => ({ digits, decimals });

  it.each([
    ["a whole amount, 0 digits", amount(120n, 0), 0, 120],
    ["a whole amount, 2 digits", amount(120n, 0), 2, 12_000],
    ["one decimal, 2 digits", amount(1205n, 1), 2, 12_050],
    ["two decimals, 2 digits", amount(12_050n, 2), 2, 12_050],
  ])("scales %s", (_, parsed, digits, expected) => {
    expect(toMinorUnits(parsed, digits)).toEqual({ ok: true, value: expected });
  });

  it("refuses any decimal in a currency with 0 digits", () => {
    expect(toMinorUnits(amount(1205n, 1), 0)).toEqual({
      ok: false,
      error: "amount.too_many_decimals",
    });
  });
});
