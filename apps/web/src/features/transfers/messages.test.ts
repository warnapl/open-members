import { describe, expect, it } from "vitest";
import { settlementActionErrorMessage } from "@/features/settlement/messages";
import { TRANSFER_NOT_FOUND_MESSAGE, transferActionErrorMessage } from "./messages";

describe("transferActionErrorMessage", () => {
  it.each([
    ["transfer.not_found", "Nie ma takiego przelewu w rejestrze."],
    [
      "transfer.save_failed",
      "Nie udało się zapisać przelewu. Sprawdź w rejestrze, czy się nie zapisał, zanim spróbujesz ponownie.",
    ],
    [
      "transfer.settled",
      "Ten przelew został w międzyczasie rozliczony. Rozliczonego przelewu nie można poprawić, można go tylko usunąć.",
    ],
    ["transfer.stale", "Przelew zmienił się w międzyczasie. Odśwież stronę i spróbuj ponownie."],
    [
      "transfer.correct_failed",
      "Nie udało się zapisać poprawki. Sprawdź w rejestrze, czy przelew się zmienił, zanim spróbujesz ponownie.",
    ],
    [
      "transfer.delete_failed",
      "Nie udało się usunąć przelewu. Sprawdź w rejestrze, czy nadal tam jest, zanim spróbujesz ponownie.",
    ],
    ["auth.forbidden", "Nie masz uprawnień do tej operacji."],
    ["something.else", "Nie udało się wykonać operacji. Spróbuj ponownie."],
  ] as const)("gives %s its Polish message", (code, message) => {
    expect(transferActionErrorMessage(code)).toBe(message);
  });

  it("shows transfer.not_found with the settlement feature's text, so one code has one text", () => {
    expect(settlementActionErrorMessage("transfer.not_found")).toBe(TRANSFER_NOT_FOUND_MESSAGE);
    expect(transferActionErrorMessage("transfer.not_found")).toBe(TRANSFER_NOT_FOUND_MESSAGE);
  });
});
