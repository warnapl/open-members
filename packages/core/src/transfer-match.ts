import type { CalendarDate } from "./calendar-date.ts";
import type { CurrencyCode } from "./currency.ts";
import type { Money } from "./money.ts";

declare const transferMatchKeyBrand: unique symbol;

/** What two Transfers must share to look like the same bank transfer (D28). */
export interface TransferMatchFields {
  readonly transferDate: CalendarDate;
  readonly amount: Money;
  readonly currency: CurrencyCode;
  readonly sender: string;
  readonly title: string;
}

/**
 * Equal for two Transfers exactly when an imported row should be marked as possibly
 * imported before. Compare keys with `===` or keep them in a `Set`; never parse one.
 */
export type TransferMatchKey = string & { readonly [transferMatchKeyBrand]: true };

/**
 * NFC, trimmed, every run of whitespace as one space, lower case. `toLowerCase()` is
 * locale-independent; Polish letters are kept, so `skladka` never matches `składka` (Q2).
 */
function normalizeText(text: string): string {
  return text.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
}

/**
 * The import's match rule (D28): a hint, never a skip. The date, the amount and the
 * currency compare exactly; the Sender and the title ignore letter case, surrounding
 * spaces and repeated spaces (import-csv spec, Q2). The key is a JSON array, so no
 * Sender or title can run into another field.
 */
export function transferMatchKey(transfer: TransferMatchFields): TransferMatchKey {
  return JSON.stringify([
    transfer.transferDate,
    transfer.amount,
    transfer.currency,
    normalizeText(transfer.sender),
    normalizeText(transfer.title),
  ]) as TransferMatchKey;
}
