import { duesYearFromNumber, type DuesYear } from "@open-members/core";
import { z } from "zod";
import { formInput, UNREADABLE_FORM_MESSAGE } from "@/features/forms/form-input";
import { parseAmountText, type ParsedAmount } from "@/features/money/amount";
import { amountTextMessage } from "@/features/transfers/schemas";
import {
  MEMBER_NOT_FOUND_MESSAGE,
  MISSING_AMOUNT_MESSAGE,
  rowFieldKey,
  YEAR_NOT_LISTED_MESSAGE,
} from "./messages";

// The settle form's input (settle-transfer spec, section 4). The form posts three fields:
// `transferId`, `version` and `allocations`, one hidden field holding the rows as JSON. One
// JSON field keeps the action registry's string-valued input and `formInput` unchanged. Row
// errors come back keyed `allocations.<row>.member`, `.year` or `.amount`; whole-Settlement
// errors as form errors. The handler converts each amount in the Transfer's currency and the
// core decides the Settlement.

// `then` (#87) is optional: `next` sends the Operator on to the next unsettled Transfer after a
// save; anything else, or nothing, lands on the register as before.
export const SETTLE_FIELDS = ["transferId", "version", "allocations", "then"] as const;

/** E7: more rows than any real Settlement needs is refused as unreadable. */
export const MAX_SETTLEMENT_ROWS = 100;

/** One row as the form typed it, each part parsed; the amount is not yet in minor units. */
export interface SettlementRowInput {
  memberId: string;
  duesYear: DuesYear;
  amount: ParsedAmount;
}

/** Where a successful save goes: the next unsettled Transfer, or the register (`null`). */
export type SettleThen = "next" | null;

export interface SettleTransferInput {
  transferId: string;
  version: number;
  rows: SettlementRowInput[];
  then: SettleThen;
}

// A row is only the three keys the form writes; anything else in it is ignored. Values of
// the wrong type are checked per row below, so one bad row does not hide the others.
const rawRow = z.object({ memberId: z.unknown(), duesYear: z.unknown(), amount: z.unknown() });
const rawRows = z.array(rawRow).max(MAX_SETTLEMENT_ROWS);

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

const uuid = z.uuid();

function parseRow(
  row: z.output<typeof rawRow>,
  index: number,
  addIssue: (key: string, message: string) => void,
): SettlementRowInput | null {
  let valid = true;

  const memberId = uuid.safeParse(row.memberId);
  if (!memberId.success) {
    // A malformed id is answered like an unknown Member.
    addIssue(rowFieldKey(index, "member"), MEMBER_NOT_FOUND_MESSAGE);
    valid = false;
  }

  const duesYear = typeof row.duesYear === "number" ? duesYearFromNumber(row.duesYear) : null;
  if (!duesYear?.ok) {
    addIssue(rowFieldKey(index, "year"), YEAR_NOT_LISTED_MESSAGE);
    valid = false;
  }

  let amount: ParsedAmount | null = null;
  const amountText = typeof row.amount === "string" ? row.amount.trim() : null;
  if (amountText === null || amountText.length === 0) {
    addIssue(rowFieldKey(index, "amount"), MISSING_AMOUNT_MESSAGE);
  } else {
    const parsed = parseAmountText(amountText);
    if (parsed.ok) amount = parsed.value;
    else addIssue(rowFieldKey(index, "amount"), amountTextMessage(parsed.error));
  }

  if (!valid || amount === null || !memberId.success || !duesYear?.ok) return null;
  return { memberId: memberId.data.toLowerCase(), duesYear: duesYear.value, amount };
}

const versionText = z
  .string()
  .regex(/^\d{1,9}$/)
  .transform(Number)
  .refine((version) => version >= 1);
const fieldText = z.string();

export const settleTransferInputSchema = formInput(
  SETTLE_FIELDS,
  // Every field is checked in one place, so a missing or malformed id, version or JSON (a
  // broken page, not the Operator's typing) gives one root error (E7), and row errors keep
  // their own keys.
  z
    .object(
      {
        transferId: z.unknown(),
        version: z.unknown(),
        allocations: z.unknown(),
        then: z.unknown().optional(),
      },
      { error: UNREADABLE_FORM_MESSAGE },
    )
    .transform((fields, ctx): SettleTransferInput => {
      const unreadable = () => {
        ctx.issues.push({ code: "custom", message: UNREADABLE_FORM_MESSAGE, input: fields });
        return z.NEVER;
      };
      const transferId = uuid.safeParse(fields.transferId);
      const version = versionText.safeParse(fields.version);
      const text = fieldText.safeParse(fields.allocations);
      if (!transferId.success || !version.success || !text.success) return unreadable();
      const json = parseJson(text.data);
      if (!json.ok) return unreadable();
      const rows = rawRows.safeParse(json.value);
      if (!rows.success) return unreadable();

      const parsedRows: SettlementRowInput[] = [];
      rows.data.forEach((row, index) => {
        const parsed = parseRow(row, index, (key, message) => {
          ctx.issues.push({ code: "custom", message, input: row, path: [key] });
        });
        if (parsed) parsedRows.push(parsed);
      });
      if (parsedRows.length !== rows.data.length) return z.NEVER;
      return {
        transferId: transferId.data.toLowerCase(),
        version: version.data,
        rows: parsedRows,
        then: fields.then === "next" ? "next" : null,
      };
    }),
);
