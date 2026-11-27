import { actionErrorMessage } from "@/features/forms/action-error-message";
import { UNREADABLE_FORM_MESSAGE } from "@/features/forms/form-input";
import type { ActionErrorCode, ActionResult } from "@/server/action-wrappers";
import { HIDDEN_FIELDS } from "./schemas";

// The Polish messages of the transfers actions' error codes (add-transfer spec, section 3;
// edit-transfer spec, section 4). `transfer.not_found` is shared with the settlement
// feature, so one code never shows two texts (BACKWARD_COMPATIBILITY.md §5). No server-only
// imports: the client forms read it.

/** The codes the transfers actions return besides the wrappers' and the field errors. */
export type TransferActionErrorCode =
  | "transfer.not_found"
  | "transfer.save_failed"
  | "transfer.settled"
  | "transfer.stale"
  | "transfer.correct_failed"
  | "transfer.delete_failed";

export const TRANSFER_NOT_FOUND_MESSAGE = "Nie ma takiego przelewu w rejestrze.";

export const TRANSFER_SAVE_FAILED_MESSAGE =
  "Nie udało się zapisać przelewu. Sprawdź w rejestrze, czy się nie zapisał, zanim spróbujesz ponownie.";

// A Record over the closed union: a code without a message is a type error.
const TRANSFER_ACTION_MESSAGES: Record<TransferActionErrorCode, string> = {
  "transfer.not_found": TRANSFER_NOT_FOUND_MESSAGE,
  "transfer.save_failed": TRANSFER_SAVE_FAILED_MESSAGE,
  "transfer.settled":
    "Ten przelew został w międzyczasie rozliczony. Rozliczonego przelewu nie można poprawić, " +
    "można go tylko usunąć.",
  "transfer.stale": "Przelew zmienił się w międzyczasie. Odśwież stronę i spróbuj ponownie.",
  "transfer.correct_failed":
    "Nie udało się zapisać poprawki. Sprawdź w rejestrze, czy przelew się zmienił, zanim " +
    "spróbujesz ponownie.",
  "transfer.delete_failed":
    "Nie udało się usunąć przelewu. Sprawdź w rejestrze, czy nadal tam jest, zanim spróbujesz " +
    "ponownie.",
};

function isTransferActionCode(code: string): code is TransferActionErrorCode {
  return Object.hasOwn(TRANSFER_ACTION_MESSAGES, code);
}

/** The message for a transfers action's error code, falling back to the wrappers' messages. */
export function transferActionErrorMessage(code: ActionErrorCode): string {
  return isTransferActionCode(code) ? TRANSFER_ACTION_MESSAGES[code] : actionErrorMessage(code);
}

/**
 * The form-level message of the correction and deletion forms: an action's error code, or
 * one unreadable-form message for missing or malformed hidden fields (edit-transfer spec,
 * section 2). Errors of the correction's editable fields stay next to their fields.
 */
export function transferFormMessage(state: ActionResult<never> | null): string | null {
  if (!state || state.ok) return null;
  if ("error" in state) return transferActionErrorMessage(state.error);
  const hiddenFieldError = HIDDEN_FIELDS.some(
    (field) => (state.fieldErrors[field]?.length ?? 0) > 0,
  );
  if (hiddenFieldError) return UNREADABLE_FORM_MESSAGE;
  return state.formErrors.length > 0 ? state.formErrors.join(" ") : null;
}
