import type { CurrencyCode } from "@open-members/core";
import { formatMoney } from "@/features/money/format";
import { NOTHING_SELECTED_MESSAGE } from "./messages";
import type { ImportPreviewRow } from "./preview";
import type { ImportRowInput } from "./schemas";

// The preview's selection (import-csv spec, section 6; D27, D32). Rows are keyed by their
// line in the file, which is unique. Pure, so the component's rules are unit tested.

export type Selection = ReadonlySet<number>;

/** „Zaznacz wszystkie”: checked when every row is ticked, mixed when some are. */
export function selectionState(rows: readonly ImportPreviewRow[], selected: Selection) {
  const count = rows.filter((row) => selected.has(row.line)).length;
  if (count === 0) return "none";
  return count === rows.length ? "all" : "some";
}

/** „Zaznacz wszystkie” ticks every offered row, marked ones included; pressed again, none. */
export function toggleAll(rows: readonly ImportPreviewRow[], selected: Selection): Selection {
  return selectionState(rows, selected) === "all"
    ? new Set()
    : new Set(rows.map((row) => row.line));
}

export function toggleRow(selected: Selection, line: number): Selection {
  const next = new Set(selected);
  if (next.has(line)) next.delete(line);
  else next.add(line);
  return next;
}

/** The ticked rows, in file order. */
export function selectedRows(
  rows: readonly ImportPreviewRow[],
  selected: Selection,
): ImportPreviewRow[] {
  return rows.filter((row) => selected.has(row.line));
}

/** „Zaznaczono: 4 z 8 (600,00 zł).” */
export function selectionSummary(
  rows: readonly ImportPreviewRow[],
  selected: Selection,
  currency: CurrencyCode,
): string {
  const ticked = selectedRows(rows, selected);
  // A bigint, so 1000 large amounts never lose precision.
  const total = ticked.reduce((sum, row) => sum + BigInt(row.amountMinor), 0n);
  return `Zaznaczono: ${ticked.length} z ${rows.length} (${formatMoney(total, currency)}).`;
}

/** The `rows` field `importTransfersAction` reads: the ticked rows' values as JSON. */
export function importRowsField(rows: readonly ImportPreviewRow[], selected: Selection): string {
  return JSON.stringify(
    selectedRows(rows, selected).map((row): ImportRowInput => ({
      transferDate: row.transferDate,
      amountMinor: String(row.amountMinor),
      sender: row.sender,
      title: row.title,
    })),
  );
}

/** The message shown instead of sending an empty selection, or null when rows are ticked. */
export function emptySelectionMessage(
  rows: readonly ImportPreviewRow[],
  selected: Selection,
): string | null {
  return selectedRows(rows, selected).length === 0 ? NOTHING_SELECTED_MESSAGE : null;
}
