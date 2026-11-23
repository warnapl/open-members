import { err, ok, type Result } from "./result.js";

declare const moneyBrand: unique symbol;

/**
 * An amount in PLN, stored as an integer number of grosze (1 PLN = 100 grosze).
 * Integers avoid floating-point rounding errors in dues calculations.
 */
export type Money = number & { readonly [moneyBrand]: true };

export type MoneyError = "money.not_integer_grosze" | "money.negative" | "money.too_large";

export function moneyFromGrosze(grosze: number): Result<Money, MoneyError> {
  if (!Number.isSafeInteger(grosze)) {
    return err(Number.isInteger(grosze) ? "money.too_large" : "money.not_integer_grosze");
  }
  if (grosze < 0) {
    return err("money.negative");
  }
  return ok(grosze as Money);
}

export const ZERO = 0 as Money;

export function addMoney(a: Money, b: Money): Money {
  const sum = a + b;
  if (!Number.isSafeInteger(sum)) {
    throw new RangeError("Money overflow");
  }
  return sum as Money;
}

export function sumMoney(amounts: Iterable<Money>): Money {
  let total = ZERO;
  for (const amount of amounts) {
    total = addMoney(total, amount);
  }
  return total;
}
