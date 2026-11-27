import { z } from "zod";
import {
  formInput,
  INVALID_FIELD_MESSAGE,
  UNREADABLE_FORM_MESSAGE,
} from "@/features/forms/form-input";
import { MAX_FILE_BYTES, MAX_OPERATIONS } from "./limits";
import {
  FILE_MISSING_MESSAGE,
  FILE_TOO_LARGE_MESSAGE,
  NOTHING_SELECTED_MESSAGE,
  ROWS_UNREADABLE_MESSAGE,
} from "./messages";

// Stage 1 of the import's two actions (import-csv spec, section 4). Stage 2, the rules of a
// Transfer, needs the Organization's currency and today's date, so the handlers run it.

/** The browser sends an empty `File` with no name when nothing was chosen. */
function isNoFile(value: unknown): boolean {
  return value === undefined || (value instanceof File && value.size === 0 && value.name === "");
}

export const previewTransferImportInputSchema = formInput(
  ["file"],
  z
    .object({ file: z.unknown().optional() }, { error: UNREADABLE_FORM_MESSAGE })
    .transform((fields, ctx): { file: File } => {
      const fail = (message: string) => {
        ctx.issues.push({ code: "custom", message, input: fields.file, path: ["file"] });
        return z.NEVER;
      };
      if (isNoFile(fields.file)) return fail(FILE_MISSING_MESSAGE);
      if (!(fields.file instanceof File)) return fail(INVALID_FIELD_MESSAGE);
      if (fields.file.size > MAX_FILE_BYTES) return fail(FILE_TOO_LARGE_MESSAGE);
      return { file: fields.file };
    }),
  { fileFields: ["file"] },
);

/** One ticked row as the browser sends it: the preview's values, nothing else. */
export interface ImportRowInput {
  transferDate: string;
  /** Minor units of the Organization's currency, as digits. */
  amountMinor: string;
  sender: string;
  title: string;
}

// Extra keys in a row (an `organizationId`, a `currency`) are stripped (E14).
const rowSchema = z.object({
  transferDate: z.string(),
  amountMinor: z.string().regex(/^[0-9]{1,16}$/),
  sender: z.string(),
  title: z.string(),
});
const rowsSchema = z.array(rowSchema).max(MAX_OPERATIONS);

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

/**
 * `rows` is one field holding the ticked rows as JSON, as the settle form's `allocations`.
 * Unparseable JSON, a wrong shape or more than 1000 rows is one form error; so is an empty
 * selection, with its own message.
 */
export const importTransfersInputSchema = formInput(
  ["rows"],
  z
    .object({ rows: z.unknown().optional() }, { error: UNREADABLE_FORM_MESSAGE })
    .transform((fields, ctx): { rows: ImportRowInput[] } => {
      const fail = (message: string) => {
        ctx.issues.push({ code: "custom", message, input: fields.rows });
        return z.NEVER;
      };
      if (typeof fields.rows !== "string") return fail(ROWS_UNREADABLE_MESSAGE);
      const json = parseJson(fields.rows);
      if (!json.ok) return fail(ROWS_UNREADABLE_MESSAGE);
      const rows = rowsSchema.safeParse(json.value);
      if (!rows.success) return fail(ROWS_UNREADABLE_MESSAGE);
      if (rows.data.length === 0) return fail(NOTHING_SELECTED_MESSAGE);
      return { rows: rows.data };
    }),
);
