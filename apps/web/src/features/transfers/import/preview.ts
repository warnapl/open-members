import {
  transferMatchKey,
  type CalendarDate,
  type CurrencyCode,
  type Money,
  type NewTransfer,
  type TransferMatchKey,
} from "@open-members/core";
import type { LeftOutReason, MappedRow } from "./map-export-row";

// What the preview shows (import-csv spec, section 4). Pure: the marks come from the given
// set of the register's match keys. No server-only imports: the client component reads the
// types.

export interface ImportPreviewRow {
  /** 1-based record number in the file, for the row's label. */
  line: number;
  transferDate: CalendarDate;
  amountMinor: Money;
  /** The name only (Q1). */
  sender: string;
  title: string;
  /** A Transfer of the Organization has the same match key (D28). A hint only. */
  possibleDuplicate: boolean;
}

export interface ImportPreview {
  /** Data records in the file. */
  operationCount: number;
  currency: CurrencyCode;
  /** The offered rows, in file order. */
  rows: ImportPreviewRow[];
  leftOut: Partial<Record<LeftOutReason, number>>;
}

export interface MappedRecord {
  line: number;
  row: MappedRow;
}

/** The earliest and the latest date among the offered rows, or null when none is offered. */
export function offeredDateRange(
  mapped: readonly MappedRecord[],
): { from: CalendarDate; to: CalendarDate } | null {
  let from: CalendarDate | null = null;
  let to: CalendarDate | null = null;
  for (const { row } of mapped) {
    if (!row.ok) continue;
    const date = row.value.transferDate;
    if (from === null || date < from) from = date;
    if (to === null || date > to) to = date;
  }
  return from !== null && to !== null ? { from, to } : null;
}

/**
 * The offered rows with their marks and the left-out counts. Rows of the file are never
 * compared with each other (Q3): a key matches every identical row.
 */
export function buildImportPreview(
  mapped: readonly MappedRecord[],
  operationCount: number,
  currency: CurrencyCode,
  existing: ReadonlySet<TransferMatchKey>,
): ImportPreview {
  const rows: ImportPreviewRow[] = [];
  const leftOut: Partial<Record<LeftOutReason, number>> = {};
  for (const { line, row } of mapped) {
    if (!row.ok) {
      leftOut[row.reason] = (leftOut[row.reason] ?? 0) + 1;
      continue;
    }
    rows.push(previewRow(line, row.value, existing));
  }
  return { operationCount, currency, rows, leftOut };
}

function previewRow(
  line: number,
  transfer: NewTransfer,
  existing: ReadonlySet<TransferMatchKey>,
): ImportPreviewRow {
  return {
    line,
    transferDate: transfer.transferDate,
    amountMinor: transfer.amount,
    sender: transfer.sender,
    title: transfer.title,
    possibleDuplicate: existing.has(transferMatchKey(transfer)),
  };
}
