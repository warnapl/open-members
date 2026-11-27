import { minorUnitDigits, type CurrencyCode, type Money } from "@open-members/core";

/** The exact decimal string of an amount: `24000` with 2 digits is `"240.00"`. */
function decimalValue(amount: Money | bigint, digits: number): Money | bigint | `${number}` {
  if (digits === 0) return amount;
  const padded = String(amount).padStart(digits + 1, "0");
  return `${padded.slice(0, -digits)}.${padded.slice(-digits)}` as `${number}`;
}

/**
 * Formats minor units in Polish: `24000` in `PLN` is `240,00 zł`. The exact decimal string
 * goes to `Intl.NumberFormat`, so the amount is never divided as a float (ADR-0004).
 * Aggregates can be passed as non-negative bigints when they exceed Money's range.
 */
export function formatMoney(amount: Money | bigint, currency: CurrencyCode): string {
  const digits = minorUnitDigits(currency);
  return new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(decimalValue(amount, digits));
}

/** The currency's symbol in Polish, for a field label: `PLN` → `zł`. */
export function currencySymbol(currency: CurrencyCode): string {
  const parts = new Intl.NumberFormat("pl-PL", { style: "currency", currency }).formatToParts(0);
  return parts.find((part) => part.type === "currency")?.value ?? currency;
}

/**
 * The amount as a form field shows it, without the symbol: `24000` in `PLN` is `240,00`
 * (edit-transfer spec, section 5). The amount parser reads it back, groups included.
 */
export function formatAmountForInput(amount: Money, currency: CurrencyCode): string {
  const digits = minorUnitDigits(currency);
  return new Intl.NumberFormat("pl-PL", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(decimalValue(amount, digits));
}
