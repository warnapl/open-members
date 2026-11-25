// Amounts as people type them, in Polish or English notation: `120`, `120,50`, `120.50`,
// `1 234,50`. Shared by the add form (#15) and the CSV import (#16). Never floating point:
// the digits are kept as a `bigint` and scaled to the currency's minor units exactly.

/**
 * An amount as typed, exactly: `digits` without the separator and how many of them came
 * after it. `120,5` is `{ digits: 1205n, decimals: 1 }`. Never negative.
 */
export interface ParsedAmount {
  readonly digits: bigint;
  readonly decimals: number;
}

export type AmountParseError = "amount.invalid_format" | "money.negative";
export type AmountConversionError = "amount.too_many_decimals" | "amount.too_large";

type Parsed<T, E> = { ok: true; value: T } | { ok: false; error: E };

// Plain digits, or conventional groups: 1–3 digits, then groups of exactly three, each
// after one space, NBSP (U+00A0) or narrow NBSP (U+202F). Then optionally `,` or `.` and
// one to four digits. Irregular grouping is refused rather than joined, so a typo never
// silently changes the amount.
const AMOUNT = /^(-?)(\d+|\d{1,3}(?:[   ]\d{3})+)(?:[,.](\d{1,4}))?$/;

/** Parses trimmed text. `-5` is `money.negative`; anything off the grammar is a format error. */
export function parseAmountText(text: string): Parsed<ParsedAmount, AmountParseError> {
  const match = AMOUNT.exec(text);
  if (!match) return { ok: false, error: "amount.invalid_format" };
  const [, sign = "", whole = "", fraction = ""] = match;
  if (sign === "-") return { ok: false, error: "money.negative" };
  return {
    ok: true,
    value: { digits: BigInt(whole.replace(/\D/g, "") + fraction), decimals: fraction.length },
  };
}

/** The largest amount `Money` and the `amount_minor` column hold (ADR-0004). */
export const MAX_MINOR_UNITS = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * Scales the amount to the currency's minor units with `bigint` arithmetic, so an
 * over-long amount is refused before it ever becomes a JavaScript number.
 */
export function toMinorUnits(
  amount: ParsedAmount,
  currencyDigits: number,
): Parsed<number, AmountConversionError> {
  if (amount.decimals > currencyDigits) return { ok: false, error: "amount.too_many_decimals" };
  const minorUnits = amount.digits * 10n ** BigInt(currencyDigits - amount.decimals);
  if (minorUnits > MAX_MINOR_UNITS) return { ok: false, error: "amount.too_large" };
  return { ok: true, value: Number(minorUnits) };
}
