import type { ActionErrorCode } from "@/server/action-wrappers";

/** The codes the action wrappers themselves return (operator-only spec, Q3 and Q8). */
type WrapperErrorCode = "auth.unauthenticated" | "auth.forbidden" | "action.invalid_call";

// A Record over the closed union: removing a message is a type error.
const WRAPPER_MESSAGES: Record<WrapperErrorCode, string> = {
  "auth.unauthenticated": "Sesja wygasła. Zaloguj się ponownie.",
  "auth.forbidden": "Nie masz uprawnień do tej operacji.",
  "action.invalid_call": "Nie udało się wysłać formularza. Odśwież stronę i spróbuj ponownie.",
};

export const UNKNOWN_ACTION_ERROR_MESSAGE = "Nie udało się wykonać operacji. Spróbuj ponownie.";

function isWrapperCode(code: string): code is WrapperErrorCode {
  return Object.hasOwn(WRAPPER_MESSAGES, code);
}

/**
 * The Polish message a form shows in its `FormError` for a refused action. A feature
 * checks its own codes first (for example `transfer.save_failed`) and falls back to this.
 * `auth.unauthenticated` also needs a „Zaloguj się” link, which the form adds.
 */
export function actionErrorMessage(code: ActionErrorCode): string {
  return isWrapperCode(code) ? WRAPPER_MESSAGES[code] : UNKNOWN_ACTION_ERROR_MESSAGE;
}
