import type { CalendarDate } from "./calendar-date.ts";
import type { CurrencyCode } from "./currency.ts";
import type { Money } from "./money.ts";
import { err, ok, type Result } from "./result.ts";

/** Longest title, in code points, as PostgreSQL's `char_length` counts them. */
export const TRANSFER_TITLE_MAX_LENGTH = 140;
/** Longest Sender name, in code points. */
export const TRANSFER_SENDER_MAX_LENGTH = 140;

/**
 * One incoming bank transfer, checked and normalized, before it is saved. It is unsettled
 * until its Settlement is saved, so it changes no Member's dues on its own.
 */
export interface NewTransfer {
  readonly transferDate: CalendarDate;
  /** Minor units of `currency`. */
  readonly amount: Money;
  readonly currency: CurrencyCode;
  /** Trimmed. The Sender's name only: never an account number or an address. */
  readonly sender: string;
  /** Trimmed. Only a hint about whom the Transfer is for; the member register decides. */
  readonly title: string;
}

export type TransferError =
  | "transfer.amount_not_positive"
  | "transfer.date_in_future"
  | "transfer.sender_empty"
  | "transfer.sender_too_long"
  | "transfer.title_empty"
  | "transfer.title_too_long";

function codePoints(text: string): number {
  return [...text].length;
}

function isAfter(left: CalendarDate, right: CalendarDate): boolean {
  // `YYYY-MM-DD` orders as text.
  return left > right;
}

/**
 * Checks a Transfer typed by hand or read from a bank export: a positive amount, a date
 * not after `today`, and a Sender and a title of 1–140 code points after trimming. Returns
 * every failed rule, in field order, or the normalized Transfer to save.
 */
export function newTransfer(
  input: {
    transferDate: CalendarDate;
    amount: Money;
    currency: CurrencyCode;
    sender: string;
    title: string;
  },
  today: CalendarDate,
): Result<NewTransfer, readonly TransferError[]> {
  const sender = input.sender.trim();
  const title = input.title.trim();
  const errors: TransferError[] = [];

  if (isAfter(input.transferDate, today)) errors.push("transfer.date_in_future");
  if (input.amount <= 0) errors.push("transfer.amount_not_positive");
  if (sender.length === 0) errors.push("transfer.sender_empty");
  else if (codePoints(sender) > TRANSFER_SENDER_MAX_LENGTH) errors.push("transfer.sender_too_long");
  if (title.length === 0) errors.push("transfer.title_empty");
  else if (codePoints(title) > TRANSFER_TITLE_MAX_LENGTH) errors.push("transfer.title_too_long");

  if (errors.length > 0) return err(errors);
  return ok({
    transferDate: input.transferDate,
    amount: input.amount,
    currency: input.currency,
    sender,
    title,
  });
}
