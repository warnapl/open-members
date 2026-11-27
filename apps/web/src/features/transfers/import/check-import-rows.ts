import {
  calendarDateFromIso,
  moneyFromMinorUnits,
  newTransfer,
  type CalendarDate,
  type CurrencyCode,
  type NewTransfer,
} from "@open-members/core";
import { MAX_MINOR_UNITS } from "@/features/money/amount";
import { hasControlCharacter } from "./map-export-row";
import type { ImportRowInput } from "./schemas";

/**
 * Stage 2 of the import (import-csv spec, section 4; Q6): each ticked row is checked like a
 * Transfer typed by hand, in the Organization's currency and against today's date, read
 * again on the server. Returns the normalized Transfers to save, or null when any row
 * fails, so either every row is saved or none. Only a tampered request fails here: the
 * preview offers only rows that pass these checks.
 */
export function checkImportRows(
  rows: readonly ImportRowInput[],
  currency: CurrencyCode,
  today: CalendarDate,
): NewTransfer[] | null {
  const transfers: NewTransfer[] = [];
  for (const row of rows) {
    const transferDate = calendarDateFromIso(row.transferDate);
    if (!transferDate.ok) return null;
    // `MAX_MINOR_UNITS` is a bigint, so the comparison never loses precision.
    const minorUnits = BigInt(row.amountMinor);
    if (minorUnits > MAX_MINOR_UNITS) return null;
    const amount = moneyFromMinorUnits(Number(minorUnits));
    if (!amount.ok) return null;
    if (hasControlCharacter(row.sender) || hasControlCharacter(row.title)) return null;
    const transfer = newTransfer(
      {
        transferDate: transferDate.value,
        amount: amount.value,
        currency,
        sender: row.sender,
        title: row.title,
      },
      today,
    );
    if (!transfer.ok) return null;
    transfers.push(transfer.value);
  }
  return transfers;
}
