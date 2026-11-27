// The layout of a bank's CSV export (import-csv spec, Q9). One format exists today; another
// bank is a new format and its tests, and choosing between formats waits until then.

export interface BankExportColumns {
  readonly transferDate: string;
  readonly amount: string;
  readonly currency: string;
  readonly sender: string;
  readonly title: string;
}

export type BankExportColumn = keyof BankExportColumns;

export interface BankExportFormat {
  /** One character, never `|`: the Sender cut relies on `|` inside a field (Q1). */
  readonly delimiter: string;
  /** The header names of D19's five columns, found by name in any order. */
  readonly columns: BankExportColumns;
}

/** The columns in the order the messages name them. */
export const BANK_EXPORT_COLUMNS: readonly BankExportColumn[] = [
  "transferDate",
  "amount",
  "currency",
  "sender",
  "title",
];

/** The bank's export: `,`-separated, with D19's five Polish column names. */
export const DEFAULT_BANK_EXPORT_FORMAT: BankExportFormat = {
  delimiter: ",",
  columns: {
    transferDate: "Data księgowania",
    amount: "Kwota",
    currency: "Waluta",
    sender: "Dane kontrahenta",
    title: "Tytuł operacji",
  },
};
