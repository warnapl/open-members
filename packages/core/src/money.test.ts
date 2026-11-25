import { describe, expect, it } from "vitest";
import { moneyFromMinorUnits, sumMoney, type Money } from "./money.ts";

const money = (minorUnits: number): Money => {
  const result = moneyFromMinorUnits(minorUnits);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

describe("moneyFromMinorUnits", () => {
  it.each([0, 1, 12_000, Number.MAX_SAFE_INTEGER])("accepts %s whole minor units", (input) => {
    expect(moneyFromMinorUnits(input)).toEqual({ ok: true, value: input });
  });

  it.each([
    [10.5, "money.not_integer_minor_units"],
    [Number.NaN, "money.not_integer_minor_units"],
    [Number.POSITIVE_INFINITY, "money.not_integer_minor_units"],
    [-1, "money.negative"],
    [Number.MAX_SAFE_INTEGER + 1, "money.too_large"],
  ])("rejects %s with %s", (input, error) => {
    expect(moneyFromMinorUnits(input)).toEqual({ ok: false, error });
  });
});

describe("sumMoney", () => {
  it("adds amounts exactly, without floating-point drift", () => {
    expect(sumMoney([money(10), money(20)])).toBe(30);
  });

  it("returns zero for no amounts", () => {
    expect(sumMoney([])).toBe(0);
  });
});
