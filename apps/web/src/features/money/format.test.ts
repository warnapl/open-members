import { currencyFromCode, moneyFromMinorUnits, type Money } from "@open-members/core";
import { describe, expect, it } from "vitest";
import { currencySymbol, formatMoney } from "./format";

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const PLN = unwrap(currencyFromCode("PLN"));
const money = (minorUnits: number): Money => unwrap(moneyFromMinorUnits(minorUnits));
// Polish formatting separates groups and the symbol with no-break spaces.
const NBSP = " ";

describe("formatMoney", () => {
  it.each([
    [0, `0,00${NBSP}zł`],
    [1, `0,01${NBSP}zł`],
    [12_050, `120,50${NBSP}zł`],
    [24_000, `240,00${NBSP}zł`],
    [123_450, `1234,50${NBSP}zł`],
    [1_234_500, `12${NBSP}345,00${NBSP}zł`],
    [9_007_199_254_740_991, `90${NBSP}071${NBSP}992${NBSP}547${NBSP}409,91${NBSP}zł`],
  ])("formats %s minor units of PLN exactly", (minorUnits, expected) => {
    expect(formatMoney(money(minorUnits), PLN)).toBe(expected);
  });
});

describe("currencySymbol", () => {
  it("is zł for PLN", () => {
    expect(currencySymbol(PLN)).toBe("zł");
  });
});
