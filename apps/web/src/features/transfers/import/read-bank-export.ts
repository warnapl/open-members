import Papa from "papaparse";
import {
  BANK_EXPORT_COLUMNS,
  DEFAULT_BANK_EXPORT_FORMAT,
  type BankExportColumn,
  type BankExportFormat,
} from "./bank-export-format";

// Reads a bank's CSV export into its data records (import-csv spec, section 2). Pure: the
// bytes come in, nothing is stored or logged. The only module that imports `papaparse`.

/** The header is looked for within this many records. */
export const HEADER_SEARCH_RECORDS = 20;
/** At most this many operations, so the preview stays on one page. */
export const MAX_OPERATIONS = 1000;

/** Where each of the five columns is in a record. */
export type ColumnIndexes = Readonly<Record<BankExportColumn, number>>;

export interface ExportRecord {
  /** 1-based number of the record in the file, counting the lines before the header. */
  readonly line: number;
  readonly fields: readonly string[];
}

export interface BankExport {
  readonly columns: ColumnIndexes;
  /** Every record after the header: the operations. */
  readonly records: readonly ExportRecord[];
}

export type ReadBankExportFailure =
  | { ok: false; error: "transfer_import.missing_columns"; missing: string[] }
  | { ok: false; error: "transfer_import.duplicate_column"; column: string }
  | {
      ok: false;
      error:
        | "transfer_import.not_an_export"
        | "transfer_import.no_operations"
        | "transfer_import.too_many_operations";
    };

export type ReadBankExportResult = { ok: true; value: BankExport } | ReadBankExportFailure;

/** UTF-8 first; a file that is not valid UTF-8 is read as Windows-1250. A BOM is dropped. */
export function decodeBankExport(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1250").decode(bytes);
  }
}

/** Header names compare after NFC, trimming and lower-casing (E18). */
function normalizeName(name: string): string {
  return name.normalize("NFC").trim().toLowerCase();
}

export function readBankExport(
  bytes: Uint8Array,
  format: BankExportFormat = DEFAULT_BANK_EXPORT_FORMAT,
): ReadBankExportResult {
  const text = decodeBankExport(bytes);
  // The separator always comes from the format: Papa's guess includes `|`, which the bank
  // uses inside `Dane kontrahenta` (Q1).
  const parsed = Papa.parse<string[]>(text, {
    delimiter: format.delimiter,
    skipEmptyLines: "greedy",
  });
  if (parsed.errors.some((error) => error.type === "Quotes") || parsed.data.length === 0) {
    return { ok: false, error: "transfer_import.not_an_export" };
  }
  const records = parsed.data;

  const wanted = BANK_EXPORT_COLUMNS.map((column) => ({
    column,
    name: normalizeName(format.columns[column]),
  }));

  let headerIndex = -1;
  let bestMatches = 0;
  let bestMissing: string[] = [];
  for (const [index, record] of records.slice(0, HEADER_SEARCH_RECORDS).entries()) {
    const names = new Set(record.map(normalizeName));
    const missing = wanted.filter(({ name }) => !names.has(name));
    if (missing.length === 0) {
      headerIndex = index;
      break;
    }
    const matches = wanted.length - missing.length;
    if (matches > bestMatches) {
      bestMatches = matches;
      bestMissing = missing.map(({ column }) => format.columns[column]);
    }
  }
  if (headerIndex < 0) {
    return bestMatches > 0
      ? { ok: false, error: "transfer_import.missing_columns", missing: bestMissing }
      : { ok: false, error: "transfer_import.not_an_export" };
  }

  const header = (records[headerIndex] ?? []).map(normalizeName);
  const columns = {} as Record<BankExportColumn, number>;
  for (const { column, name } of wanted) {
    if (header.indexOf(name) !== header.lastIndexOf(name)) {
      return {
        ok: false,
        error: "transfer_import.duplicate_column",
        column: format.columns[column],
      };
    }
    columns[column] = header.indexOf(name);
  }

  const operations = records
    .slice(headerIndex + 1)
    .map((fields, index): ExportRecord => ({ line: headerIndex + index + 2, fields }));
  if (operations.length === 0) return { ok: false, error: "transfer_import.no_operations" };
  if (operations.length > MAX_OPERATIONS) {
    return { ok: false, error: "transfer_import.too_many_operations" };
  }
  return { ok: true, value: { columns, records: operations } };
}
