import { actionErrorMessage } from "@/features/forms/action-error-message";
import type { ActionErrorCode } from "@/server/action-wrappers";

// The import's Polish messages (import-csv spec, sections 2 and 4). No server-only imports:
// the client component reads them.

export const FILE_MISSING_MESSAGE = "Wybierz plik CSV z wyciągiem.";
export const FILE_TOO_LARGE_MESSAGE =
  "Plik jest za duży (najwyżej 1 MB). Wyeksportuj z banku krótszy okres.";
export const ROWS_UNREADABLE_MESSAGE =
  "Nie udało się odczytać zaznaczonych przelewów. Wczytaj plik ponownie.";
export const NOTHING_SELECTED_MESSAGE = "Zaznacz co najmniej jeden przelew do importu.";

/** The file-level outcomes of reading an export, shown under the file field. */
export type ImportFileError =
  | { error: "transfer_import.missing_columns"; missing: readonly string[] }
  | { error: "transfer_import.duplicate_column"; column: string }
  | {
      error:
        | "transfer_import.not_an_export"
        | "transfer_import.no_operations"
        | "transfer_import.too_many_operations";
    };

const NOT_AN_EXPORT_MESSAGE =
  "To nie jest eksport operacji z banku w formacie CSV. Pobierz z banku eksport operacji w formacie CSV.";

export function importFileMessage(failure: ImportFileError): string {
  switch (failure.error) {
    case "transfer_import.missing_columns":
      return `W pliku brakuje kolumn: ${failure.missing.join(", ")}. Sprawdź, czy to eksport operacji z banku.`;
    case "transfer_import.duplicate_column":
      return `Kolumna ${failure.column} występuje w pliku więcej niż raz.`;
    case "transfer_import.not_an_export":
      return NOT_AN_EXPORT_MESSAGE;
    case "transfer_import.no_operations":
      return "Plik nie zawiera żadnych operacji.";
    case "transfer_import.too_many_operations":
      return "Plik ma więcej niż 1000 operacji. Wyeksportuj z banku krótszy okres.";
  }
}

/** The codes `importTransfersAction` returns besides the wrappers'. */
export type TransferImportErrorCode =
  "transfer_import.rows_invalid" | "transfer_import.save_failed";

// A Record over the closed union: a code without a message is a type error.
const IMPORT_ACTION_MESSAGES: Record<TransferImportErrorCode, string> = {
  "transfer_import.rows_invalid":
    "Zaznaczone przelewy nie spełniają zasad rejestru. Wczytaj plik ponownie.",
  "transfer_import.save_failed":
    "Nie udało się zaimportować przelewów. Sprawdź w rejestrze, czy się nie zapisały, zanim spróbujesz ponownie.",
};

function isImportCode(code: string): code is TransferImportErrorCode {
  return Object.hasOwn(IMPORT_ACTION_MESSAGES, code);
}

/** The message for an import action's error code, falling back to the wrappers' messages. */
export function transferImportErrorMessage(code: ActionErrorCode): string {
  return isImportCode(code) ? IMPORT_ACTION_MESSAGES[code] : actionErrorMessage(code);
}
