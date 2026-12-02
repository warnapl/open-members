import type {
  CurrencyCode,
  Money,
  SettlementErrorCode,
  SettlementIssue,
  SuggestionOutcome,
  SuggestionReason,
} from "@open-members/core";
import { actionErrorMessage } from "@/features/forms/action-error-message";
import { formatMoney } from "@/features/money/format";
import { TRANSFER_NOT_FOUND_MESSAGE } from "@/features/transfers/messages";
import type { ActionErrorCode } from "@/server/action-wrappers";

// The settle form's Polish messages (settle-transfer spec, section 4, Error codes and
// messages). Shared by the action, which turns the core's issues into form errors, and the
// client form, which shows the action's error codes. No server-only imports.

export const MEMBER_NOT_FOUND_MESSAGE = "Nie znaleziono członka. Odśwież stronę.";
export const YEAR_NOT_LISTED_MESSAGE = "Wybierz rok z listy.";
export const MISSING_AMOUNT_MESSAGE = "Podaj kwotę.";
export const ALREADY_SETTLED_MESSAGE = "Ten przelew jest już rozliczony.";

/** The codes the settle actions return besides the core's and the wrappers'. */
export type SettlementActionErrorCode =
  | "settlement.already_settled"
  | "settlement.stale"
  | "settlement.save_failed"
  | "transfer.not_found";

const ACTION_MESSAGES: Record<SettlementActionErrorCode, string> = {
  "settlement.already_settled": ALREADY_SETTLED_MESSAGE,
  "settlement.stale": "Przelew zmienił się w międzyczasie. Odśwież stronę i rozlicz go ponownie.",
  // One shared text for the code (edit-transfer spec, section 4).
  "transfer.not_found": TRANSFER_NOT_FOUND_MESSAGE,
  "settlement.save_failed":
    "Nie udało się zapisać rozliczenia. Nic nie zostało zapisane, a przelew pozostaje " +
    "nierozliczony. Spróbuj ponownie albo rozlicz go później.",
};

function isSettlementActionCode(code: string): code is SettlementActionErrorCode {
  return Object.hasOwn(ACTION_MESSAGES, code);
}

/** The message for a settle action's error code, falling back to the wrappers' messages. */
export function settlementActionErrorMessage(code: ActionErrorCode): string {
  return isSettlementActionCode(code) ? ACTION_MESSAGES[code] : actionErrorMessage(code);
}

/** What a message needs to know about the Settlement the core refused. */
export interface IssueContext {
  currency: CurrencyCode;
  transferAmount: Money;
  /** The proposed rows, in the order the core received them. */
  rows: readonly { duesYear: number; amount: Money }[];
  /** What is still due for a row's Member and year before this Settlement. */
  dueOf(row: number): Money;
  /** The first dues year of a row's Member. */
  startYearOf(row: number): number;
}

export type SettlementRowField = "member" | "year" | "amount";

/** The `fieldErrors` key of one row's control: `allocations.<row>.<field>`. */
export function rowFieldKey(row: number, field: SettlementRowField): string {
  return `allocations.${row}.${field}`;
}

interface MessageRule {
  /** The row control the message goes under; `null` puts it above the buttons. */
  field: SettlementRowField | null;
  message(row: number, context: IssueContext): string;
}

const rowYear = (row: number, context: IssueContext) => context.rows[row]?.duesYear ?? "";

function sumMismatchMessage(context: IssueContext): string {
  const allocated = context.rows.reduce((sum, row) => sum + BigInt(row.amount), 0n);
  const remainder = BigInt(context.transferAmount) - allocated;
  const money = (amount: bigint) => formatMoney(amount, context.currency);
  return remainder > 0n
    ? `Przypisz całą kwotę przelewu. Pozostało do przypisania: ${money(remainder)}.`
    : `Przypisania przekraczają kwotę przelewu o ${money(-remainder)}.`;
}

// A Record over the core's closed union: a new code without a message is a type error.
const ISSUE_MESSAGES: Record<SettlementErrorCode, MessageRule> = {
  "settlement.empty": { field: null, message: () => "Dodaj co najmniej jednego członka." },
  "settlement.sum_mismatch": { field: null, message: (_, c) => sumMismatchMessage(c) },
  "settlement.amount_not_positive": {
    field: "amount",
    message: () => "Podaj kwotę większą od zera.",
  },
  "settlement.duplicate_year": {
    field: "year",
    message: (row, c) => `Rok ${rowYear(row, c)} jest już przypisany temu członkowi.`,
  },
  "settlement.year_before_start": {
    field: "year",
    message: (row, c) => `Składki tego członka są należne od roku ${c.startYearOf(row)}.`,
  },
  "settlement.year_out_of_range": { field: "year", message: () => YEAR_NOT_LISTED_MESSAGE },
  "settlement.exceeds_due": {
    field: "amount",
    message: (row, c) =>
      `Kwota przekracza składkę należną za rok ${rowYear(row, c)} ` +
      `(należne: ${formatMoney(c.dueOf(row), c.currency)}).`,
  },
  "settlement.member_not_found": { field: "member", message: () => MEMBER_NOT_FOUND_MESSAGE },
  // Also reported per row when one Member's saved Allocations are in another currency; the
  // Operator can do nothing about it in the form either way, so it goes above the buttons.
  "settlement.currency_mismatch": {
    field: null,
    message: () =>
      "Waluta przelewu różni się od waluty składki. Tego przelewu nie można rozliczyć.",
  },
};

export interface SettlementErrors {
  formErrors: string[];
  fieldErrors: Record<string, string[]>;
}

/** The core's refusal as the action's validation result, each message once per place. */
export function settlementIssueErrors(
  issues: readonly SettlementIssue[],
  context: IssueContext,
): SettlementErrors {
  const errors: SettlementErrors = { formErrors: [], fieldErrors: {} };
  for (const issue of issues) {
    const rule = ISSUE_MESSAGES[issue.code];
    const row = issue.row;
    const message = rule.message(row ?? -1, context);
    const messages =
      rule.field === null || row === null
        ? errors.formErrors
        : (errors.fieldErrors[rowFieldKey(row, rule.field)] ??= []);
    if (!messages.includes(message)) messages.push(message);
  }
  return errors;
}

/** The suggestion's status at the top of the form (#87 spec, UI/UX, Suggestion states). */
export const SUGGESTION_MESSAGES: Record<SuggestionOutcome, string> = {
  filled: "Uzupełniono na podstawie tytułu i nadawcy. Sprawdź i zapisz.",
  ambiguous: "Kilku członków pasuje do tego samego nazwiska. Wybierz właściwego.",
  not_whole: "Sugerowani członkowie nie pokrywają całej kwoty.",
  currency_mismatch: "Waluta przelewu różni się od waluty składek, więc nic nie uzupełniono.",
  candidates_only: "Sprawdź sugerowanych członków i dodaj właściwych.",
  none: "Brak sugestii. Wyszukaj członka.",
};

/** Why a Member is suggested, in words: never colour alone (#87 spec, UI/UX). */
export function suggestionReasonText(reason: SuggestionReason): string {
  switch (reason.code) {
    case "name_in_title":
      return "imię i nazwisko w tytule";
    case "name_in_sender":
      return "imię i nazwisko w nadawcy";
    case "sender_history":
      return `nadawca jak we wcześniejszych rozliczeniach: ${reason.count}`;
    case "surname_only":
      return reason.field === "title" ? "nazwisko w tytule" : "nazwisko w nadawcy";
    case "ambiguous":
      return "pasuje kilku członków";
  }
}
