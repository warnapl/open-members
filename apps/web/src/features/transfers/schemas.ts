import {
  calendarDateFromIso,
  minorUnitDigits,
  moneyFromMinorUnits,
  newTransfer,
  ZERO,
  type CalendarDate,
  type CalendarDateError,
  type CurrencyCode,
  type MoneyError,
  type NewTransfer,
  type TransferError,
} from "@open-members/core";
import { z } from "zod";
import {
  formInput,
  INVALID_FIELD_MESSAGE,
  requiredText,
  UNREADABLE_FORM_MESSAGE,
} from "@/features/forms/form-input";
import {
  parseAmountText,
  toMinorUnits,
  type AmountConversionError,
  type AmountParseError,
  type ParsedAmount,
} from "@/features/money/amount";

// Validation runs in two stages (add-transfer spec, section 2). Stage 1, this schema,
// parses each field's text. Stage 2, `checkTransfer`, needs the Organization's currency
// and today's date, so the handler runs it: it converts the amount to minor units and
// applies the core's Transfer rules. A field that fails stage 1 hides stage-2 errors on
// the other fields until it is fixed.

export const TRANSFER_FIELDS = ["transferDate", "amount", "sender", "title"] as const;
export type TransferField = (typeof TRANSFER_FIELDS)[number];
export type TransferFieldErrors = Partial<Record<TransferField, string[]>>;

const MISSING = {
  transferDate: "Podaj datę przelewu.",
  amount: "Podaj kwotę.",
  sender: "Podaj nadawcę przelewu.",
  title: "Podaj tytuł przelewu.",
} as const satisfies Record<TransferField, string>;

const CONTROL_CHARACTER_MESSAGE = {
  sender: "Nadawca zawiera niedozwolone znaki.",
  title: "Tytuł zawiera niedozwolone znaki.",
} as const;

type CheckErrorCode =
  TransferError | CalendarDateError | MoneyError | AmountParseError | AmountConversionError;

/**
 * Every rule's field and message. A Record over every code, so a new code without a
 * message fails type-checking.
 */
const ERROR_MESSAGES: Record<CheckErrorCode, { field: TransferField; message: string }> = {
  "calendar_date.invalid": { field: "transferDate", message: "Podaj prawidłową datę." },
  "transfer.date_in_future": {
    field: "transferDate",
    message: "Data przelewu nie może być późniejsza niż dzisiaj.",
  },
  "amount.invalid_format": { field: "amount", message: "Podaj kwotę, np. 120 lub 120,50." },
  "amount.too_many_decimals": {
    field: "amount",
    message: "Kwota ma za dużo miejsc po przecinku.",
  },
  "amount.too_large": { field: "amount", message: "Kwota jest za duża." },
  "money.too_large": { field: "amount", message: "Kwota jest za duża." },
  "money.not_integer_minor_units": {
    field: "amount",
    message: "Podaj kwotę, np. 120 lub 120,50.",
  },
  "money.negative": { field: "amount", message: "Kwota musi być większa od zera." },
  "transfer.amount_not_positive": {
    field: "amount",
    message: "Kwota musi być większa od zera.",
  },
  "transfer.sender_empty": { field: "sender", message: MISSING.sender },
  "transfer.sender_too_long": {
    field: "sender",
    message: "Nadawca może mieć najwyżej 140 znaków.",
  },
  "transfer.title_empty": { field: "title", message: MISSING.title },
  "transfer.title_too_long": { field: "title", message: "Tytuł może mieć najwyżej 140 znaków." },
};

function messageOf(code: CheckErrorCode): string {
  return ERROR_MESSAGES[code].message;
}

/**
 * The add form's message for an amount typed as text that does not parse or convert. The
 * settle form shows the same messages for its amounts (settle-transfer spec, section 4).
 */
export function amountTextMessage(
  code: AmountParseError | AmountConversionError | MoneyError,
): string {
  return messageOf(code);
}

/** U+0000–U+001F and U+007F: PostgreSQL rejects NUL, and the register shows one line. */
function hasControlCharacter(text: string): boolean {
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

const transferDateField = requiredText(MISSING.transferDate).transform((value, ctx) => {
  const parsed = calendarDateFromIso(value);
  if (parsed.ok) return parsed.value;
  ctx.issues.push({ code: "custom", message: messageOf(parsed.error), input: value });
  return z.NEVER;
});

// Trimmed before the emptiness check, so an empty or blank amount gets one message.
const amountField = z
  .string({
    error: (issue) => (issue.input === undefined ? MISSING.amount : INVALID_FIELD_MESSAGE),
  })
  .trim()
  .min(1, MISSING.amount)
  .transform((value, ctx): ParsedAmount => {
    const parsed = parseAmountText(value);
    if (parsed.ok) return parsed.value;
    ctx.issues.push({ code: "custom", message: messageOf(parsed.error), input: value });
    return z.NEVER;
  });

function textField(field: "sender" | "title") {
  return requiredText(MISSING[field]).refine((value) => !hasControlCharacter(value), {
    message: CONTROL_CHARACTER_MESSAGE[field],
  });
}

/** What the handler receives: each field parsed, the Sender and the title as typed. */
export interface TransferFields {
  transferDate: CalendarDate;
  amount: ParsedAmount;
  sender: string;
  title: string;
}

/**
 * The four field parsers, shared by the add form and the correction (edit-transfer spec,
 * section 2), so both apply the same stage-1 rules.
 */
export const transferFieldsShape = {
  transferDate: transferDateField,
  amount: amountField,
  sender: textField("sender"),
  title: textField("title"),
};

export const createTransferInputSchema = formInput(
  TRANSFER_FIELDS,
  z.object(transferFieldsShape, { error: UNREADABLE_FORM_MESSAGE }),
);

// The hidden fields of the correction and deletion forms. A missing or malformed value is a
// broken page, not the Operator's typing: every issue reads as the unreadable-form message,
// which the forms show once above the buttons (edit-transfer spec, section 2).
export const HIDDEN_FIELDS = ["transferId", "version"] as const;
export type HiddenField = (typeof HIDDEN_FIELDS)[number];

/** Lower-cased, as `?saved=`. */
const transferIdField = z
  .uuid({ error: UNREADABLE_FORM_MESSAGE })
  .transform((id) => id.toLowerCase());
/** 1 to 999 999 999, the range of the `version` column the app can reach. */
const versionField = z
  .string({ error: UNREADABLE_FORM_MESSAGE })
  .regex(/^[1-9]\d{0,8}$/, UNREADABLE_FORM_MESSAGE)
  .transform(Number);

/** What the correction handler receives: the four fields and the version the form showed. */
export interface CorrectTransferInput extends TransferFields {
  transferId: string;
  version: number;
}

export const correctTransferInputSchema = formInput(
  [...TRANSFER_FIELDS, ...HIDDEN_FIELDS],
  z.object(
    { ...transferFieldsShape, transferId: transferIdField, version: versionField },
    { error: UNREADABLE_FORM_MESSAGE },
  ),
);

export interface DeleteTransferInput {
  transferId: string;
  version: number;
}

export const deleteTransferInputSchema = formInput(
  HIDDEN_FIELDS,
  z.object(
    { transferId: transferIdField, version: versionField },
    { error: UNREADABLE_FORM_MESSAGE },
  ),
);

export type CheckedTransfer =
  { ok: true; value: NewTransfer } | { ok: false; fieldErrors: TransferFieldErrors };

/**
 * Stage 2: converts the amount to the currency's minor units and applies the core's
 * Transfer rules. Every failure comes back together, as field errors. On success the
 * value is the normalized Transfer to save, so what is saved is what was checked.
 */
export function checkTransfer(
  fields: TransferFields,
  currency: CurrencyCode,
  today: CalendarDate,
): CheckedTransfer {
  const errors: CheckErrorCode[] = [];

  const minorUnits = toMinorUnits(fields.amount, minorUnitDigits(currency));
  const amount = minorUnits.ok ? moneyFromMinorUnits(minorUnits.value) : minorUnits;
  if (!amount.ok) errors.push(amount.error);

  // With an amount that does not convert, the core still checks the other fields. ZERO
  // stands in for it, so the amount reports only its conversion error.
  const transfer = newTransfer(
    {
      transferDate: fields.transferDate,
      amount: amount.ok ? amount.value : ZERO,
      currency,
      sender: fields.sender,
      title: fields.title,
    },
    today,
  );
  if (!transfer.ok) {
    errors.push(
      ...transfer.error.filter((code) => amount.ok || code !== "transfer.amount_not_positive"),
    );
  }

  if (errors.length > 0 || !transfer.ok) return { ok: false, fieldErrors: toFieldErrors(errors) };
  return { ok: true, value: transfer.value };
}

function toFieldErrors(codes: readonly CheckErrorCode[]): TransferFieldErrors {
  const fieldErrors: TransferFieldErrors = {};
  for (const code of codes) {
    const { field, message } = ERROR_MESSAGES[code];
    const messages = (fieldErrors[field] ??= []);
    if (!messages.includes(message)) messages.push(message);
  }
  return fieldErrors;
}
