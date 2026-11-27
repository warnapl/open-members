import { z } from "zod";

/**
 * The value a field gets when its `FormData` entry is a `File` or is repeated. It is not a
 * string, so the field's `z.string()` refuses it with `INVALID_FIELD_MESSAGE`.
 */
export const INVALID_FORM_VALUE: Readonly<{ invalidFormValue: true }> = Object.freeze({
  invalidFormValue: true,
});

/** For a field value that is not one string: a `File`, a repeated key, a number. */
export const INVALID_FIELD_MESSAGE = "Nieprawidłowa wartość pola.";

/** For input that is neither `FormData` nor a plain object. */
export const UNREADABLE_FORM_MESSAGE =
  "Nie udało się odczytać formularza. Odśwież stronę i spróbuj ponownie.";

export interface FormInputOptions {
  /** Fields whose one entry is a `File` that passes through unchanged (import-csv spec, section 5). */
  readonly fileFields?: readonly string[];
}

function toFieldObject(fields: readonly string[], fileFields: readonly string[]) {
  return (input: unknown): unknown => {
    if (!(input instanceof FormData)) return input;
    const object: Record<string, unknown> = {};
    for (const name of fields) {
      const entries = input.getAll(name);
      if (entries.length === 0) continue;
      const [only] = entries;
      const accepted = fileFields.includes(name) ? only instanceof File : typeof only === "string";
      object[name] = entries.length === 1 && accepted ? only : INVALID_FORM_VALUE;
    }
    return object;
  };
}

/**
 * Lets one schema accept a Server Action's input as `FormData` or as a plain object
 * (operator-only spec, Q7). For `FormData` it reads only the listed field names, so
 * Next.js's `$ACTION_…` entries and an `organizationId` never reach the schema. A listed
 * name with no entry is missing (`undefined`); one string entry is that string; a `File`
 * or several entries become `INVALID_FORM_VALUE`. A plain object passes through, and
 * `z.object` strips its unknown keys. Anything else fails at the root.
 *
 * A name in `options.fileFields` takes one `File` entry instead of one string: a string or
 * a repeated entry there becomes `INVALID_FORM_VALUE`. Every other field is unchanged.
 */
export function formInput<Schema extends z.ZodType>(
  fields: readonly string[],
  schema: Schema,
  options: FormInputOptions = {},
) {
  return z.preprocess(toFieldObject(fields, options.fileFields ?? []), schema);
}

/**
 * A text field that must be present and not empty. A missing or empty value gets
 * `missingMessage`; a value that is not a string gets `INVALID_FIELD_MESSAGE`.
 */
export function requiredText(missingMessage: string) {
  return z
    .string({
      error: (issue) => (issue.input === undefined ? missingMessage : INVALID_FIELD_MESSAGE),
    })
    .min(1, missingMessage);
}
