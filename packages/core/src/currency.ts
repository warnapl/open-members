import { err, ok, type Result } from "./result.js";

declare const currencyBrand: unique symbol;

/** An ISO 4217 currency code from the core's table, for example `PLN` (ADR-0004). */
export type CurrencyCode = string & { readonly [currencyBrand]: true };

export type CurrencyError = "currency.unsupported";

/**
 * The supported currencies and their minor-unit digits. This table, never the runtime's
 * ICU data, says what a stored amount means, so a Node.js upgrade cannot change it.
 * Adding a currency is one entry and a test. Changing a listed currency's digits would
 * reinterpret stored rows: a breaking change that needs a data migration.
 */
const MINOR_UNIT_DIGITS: Readonly<Record<string, number>> = {
  PLN: 2,
};

export function currencyFromCode(value: string): Result<CurrencyCode, CurrencyError> {
  return Object.hasOwn(MINOR_UNIT_DIGITS, value)
    ? ok(value as CurrencyCode)
    : err("currency.unsupported");
}

/** How many decimal places the currency has: `PLN` → 2. */
export function minorUnitDigits(currency: CurrencyCode): number {
  const digits = Object.hasOwn(MINOR_UNIT_DIGITS, currency)
    ? MINOR_UNIT_DIGITS[currency]
    : undefined;
  if (digits === undefined) {
    // A CurrencyCode only comes from currencyFromCode, so this is a programming error.
    throw new RangeError("Unsupported currency");
  }
  return digits;
}
