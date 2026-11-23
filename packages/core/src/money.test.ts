import { describe, expect, it } from "vitest";
import { moneyFromGrosze, sumMoney, type Money } from "./money.js";

const pln = (grosze: number): Money => {
  const result = moneyFromGrosze(grosze);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

describe("moneyFromGrosze", () => {
  it("accepts zero and positive whole grosze", () => {
    expect(moneyFromGrosze(0)).toEqual({ ok: true, value: 0 });
    expect(moneyFromGrosze(12_000)).toEqual({ ok: true, value: 12_000 });
  });

  it.each([
    [10.5, "money.not_integer_grosze"],
    [-1, "money.negative"],
    [Number.MAX_SAFE_INTEGER + 1, "money.too_large"],
  ])("rejects %s with %s", (input, error) => {
    expect(moneyFromGrosze(input)).toEqual({ ok: false, error });
  });
});

describe("sumMoney", () => {
  it("adds amounts exactly, without floating-point drift", () => {
    expect(sumMoney([pln(10), pln(20)])).toBe(30);
  });

  it("returns zero for no amounts", () => {
    expect(sumMoney([])).toBe(0);
  });
});
