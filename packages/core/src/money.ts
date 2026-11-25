import { err, ok, type Result } from "./result.js";

declare const moneyBrand: unique symbol;

/**
 * An amount as an integer count of a currency's minor units, for example grosze for PLN
 * (ADR-0004). The currency is not inside the value: it travels beside it as a
 * `CurrencyCode`, and amounts in different currencies are never combined. Integers avoid
 * floating-point rounding errors in dues calculations.
 */
export type Money = number & { readonly [moneyBrand]: true };

export type MoneyError = "money.not_integer_minor_units" | "money.negative" | "money.too_large";

export function moneyFromMinorUnits(minorUnits: number): Result<Money, MoneyError> {
  if (!Number.isSafeInteger(minorUnits)) {
    return err(Number.isInteger(minorUnits) ? "money.too_large" : "money.not_integer_minor_units");
  }
  if (minorUnits < 0) {
    return err("money.negative");
  }
  return ok(minorUnits as Money);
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
