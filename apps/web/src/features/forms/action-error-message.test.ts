import { describe, expect, it } from "vitest";
import { actionErrorMessage, UNKNOWN_ACTION_ERROR_MESSAGE } from "./action-error-message";

describe("actionErrorMessage", () => {
  it.each([
    ["auth.unauthenticated", "Sesja wygasła. Zaloguj się ponownie."],
    ["auth.forbidden", "Nie masz uprawnień do tej operacji."],
    ["action.invalid_call", "Nie udało się wysłać formularza. Odśwież stronę i spróbuj ponownie."],
  ] as const)("gives %s its message", (code, message) => {
    expect(actionErrorMessage(code)).toBe(message);
  });

  it.each(["transfer.save_failed", "profile.not_found", "constructor.x"] as const)(
    "falls back to a generic message for %s",
    (code) => {
      expect(actionErrorMessage(code)).toBe(UNKNOWN_ACTION_ERROR_MESSAGE);
    },
  );
});
