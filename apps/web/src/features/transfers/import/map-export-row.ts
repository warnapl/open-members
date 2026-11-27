import {
  calendarDateFromIso,
  minorUnitDigits,
  moneyFromMinorUnits,
  newTransfer,
  type CalendarDate,
  type CurrencyCode,
  type NewTransfer,
  type TransferError,
} from "@open-members/core";
import { parseAmountText, toMinorUnits } from "@/features/money/amount";
import type { ColumnIndexes } from "./read-bank-export";

// One export record to one Transfer, under the rules of a Transfer typed by hand (import-csv
// spec, section 3). Pure: the Organization's currency and today's date come in.

/**
 * Why a record is not offered (D30, D31), in the order a record breaking several rules is
 * counted: only under the first.
 */
export const LEFT_OUT_REASONS = [
  "unreadable",
  "other_currency",
  "outgoing",
  "future_date",
  "no_sender",
  "sender_too_long",
  "no_title",
  "title_too_long",
] as const;
export type LeftOutReason = (typeof LEFT_OUT_REASONS)[number];

export type MappedRow = { ok: true; value: NewTransfer } | { ok: false; reason: LeftOutReason };

// The core's rule failures, in the order of `LEFT_OUT_REASONS`.
const RULE_REASONS: readonly [TransferError, LeftOutReason][] = [
  ["transfer.amount_not_positive", "outgoing"],
  ["transfer.date_in_future", "future_date"],
  ["transfer.sender_empty", "no_sender"],
  ["transfer.sender_too_long", "sender_too_long"],
  ["transfer.title_empty", "no_title"],
  ["transfer.title_too_long", "title_too_long"],
];

/** U+0000–U+001F and U+007F: PostgreSQL rejects NUL, and the register shows one line. */
export function hasControlCharacter(text: string): boolean {
  return /[\u0000-\u001f\u007f]/.test(text);
}

// Day first, with the same separator twice: `DD.MM.YYYY` or `DD-MM-YYYY`. The four-digit year
// at the end keeps the dashed form apart from ISO `YYYY-MM-DD`.
const DAY_FIRST_DATE = /^(\d{2})([.-])(\d{2})\2(\d{4})$/;

/**
 * `YYYY-MM-DD`, `DD.MM.YYYY` or `DD-MM-YYYY`; anything else, or a day that does not exist, is
 * null. A real bank export writes `30-10-2026` (owner's sample on PR #65; the spec's E5 had
 * assumed dashed dates would not occur).
 */
function readDate(text: string): CalendarDate | null {
  const dayFirst = DAY_FIRST_DATE.exec(text);
  const iso = dayFirst ? `${dayFirst[4]}-${dayFirst[3]}-${dayFirst[1]}` : text;
  const date = calendarDateFromIso(iso);
  return date.ok ? date.value : null;
}

/**
 * Tabs, CR and LF become spaces and runs of spaces become one (E3). Null when any other
 * control character (U+0000–U+001F, U+007F) remains, as the add form refuses them.
 */
function readText(text: string): string | null {
  const oneLine = text.replace(/[\t\r\n]/g, " ").replace(/ {2,}/g, " ");
  return hasControlCharacter(oneLine) ? null : oneLine;
}

/** Only the name: the text before the first `|` (D22, Q1). */
export function senderName(field: string): string {
  const cut = field.indexOf("|");
  return cut < 0 ? field : field.slice(0, cut);
}

type Amount = { kind: "readable"; minorUnits: number | null } | { kind: "outgoing" };

/**
 * Trimmed, one leading `+` dropped, then the add form's parser. A negative amount is
 * outgoing. It is converted only in the Organization's currency: another currency's row
 * is left out for its currency, whatever its decimals. Null when it cannot be read.
 */
function readAmount(text: string, digits: number | null): Amount | null {
  const trimmed = text.trim();
  const parsed = parseAmountText(trimmed.startsWith("+") ? trimmed.slice(1) : trimmed);
  if (!parsed.ok) return parsed.error === "money.negative" ? { kind: "outgoing" } : null;
  if (digits === null) return { kind: "readable", minorUnits: null };
  const minorUnits = toMinorUnits(parsed.value, digits);
  return minorUnits.ok ? { kind: "readable", minorUnits: minorUnits.value } : null;
}

export function mapExportRow(
  fields: readonly string[],
  columns: ColumnIndexes,
  currency: CurrencyCode,
  today: CalendarDate,
): MappedRow {
  const unreadable: MappedRow = { ok: false, reason: "unreadable" };
  const field = (column: keyof ColumnIndexes): string | undefined => fields[columns[column]];

  const dateText = field("transferDate");
  const amountText = field("amount");
  const currencyText = field("currency");
  const senderText = field("sender");
  const titleText = field("title");
  // Fewer fields than the header's highest used column (a footer line, E7).
  if (
    dateText === undefined ||
    amountText === undefined ||
    currencyText === undefined ||
    senderText === undefined ||
    titleText === undefined
  ) {
    return unreadable;
  }

  const rowCurrency = currencyText.trim().toUpperCase();
  const sameCurrency = rowCurrency === currency;
  const transferDate = readDate(dateText.trim());
  const amount = readAmount(amountText, sameCurrency ? minorUnitDigits(currency) : null);
  const sender = readText(senderName(senderText));
  const title = readText(titleText);
  if (rowCurrency === "" || !transferDate || !amount || sender === null || title === null) {
    return unreadable;
  }
  if (!sameCurrency) return { ok: false, reason: "other_currency" };
  if (amount.kind === "outgoing") return { ok: false, reason: "outgoing" };

  // A converted amount is a non-negative safe integer, so `moneyFromMinorUnits` accepts it.
  const money = moneyFromMinorUnits(amount.minorUnits ?? 0);
  if (!money.ok) return unreadable;
  const transfer = newTransfer(
    { transferDate, amount: money.value, currency, sender, title },
    today,
  );
  if (transfer.ok) return transfer;
  const failed = new Set(transfer.error);
  const reason = RULE_REASONS.find(([code]) => failed.has(code))?.[1] ?? "unreadable";
  return { ok: false, reason };
}
