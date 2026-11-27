import { MAX_FILE_BYTES } from "./limits";
import { FILE_MISSING_MESSAGE, FILE_TOO_LARGE_MESSAGE } from "./messages";

/**
 * The client's check of the chosen file before the preview request (import-csv spec,
 * sections 2 and 6), or null to send it. The browser's own `FormData` is exact here: with
 * nothing chosen it holds an empty `File` with no name, which React's form encoding does
 * not keep recognisable on the server. A file over the limit is stopped here so the
 * Operator sees the message rather than Next.js's refusal of the body (E8). The server
 * checks both again.
 */
export function fileChoiceError(file: FormDataEntryValue | null): string | null {
  if (!(file instanceof File) || (file.size === 0 && file.name === "")) {
    return FILE_MISSING_MESSAGE;
  }
  return file.size > MAX_FILE_BYTES ? FILE_TOO_LARGE_MESSAGE : null;
}
