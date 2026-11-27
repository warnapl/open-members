import "server-only";
import {
  moneyFromMinorUnits,
  transferMatchKey,
  type CalendarDate,
  type TransferMatchKey,
} from "@open-members/core";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { calendarDateFromDb, calendarDateToDb } from "../dates";
import { parseCurrency } from "../queries";

/**
 * The match keys (D28) of the Organization's Transfers dated within the range, settled or
 * not, sorted for a stable result. Keys, not rows, so no Transfer of the register leaves
 * the server through the preview (import-csv spec, section 4).
 */
export async function listTransferMatchKeys(
  ctx: OrgContext,
  range: { from: CalendarDate; to: CalendarDate },
): Promise<TransferMatchKey[]> {
  const rows = await db.transfer.findMany({
    where: {
      organizationId: ctx.organizationId,
      transferDate: { gte: calendarDateToDb(range.from), lte: calendarDateToDb(range.to) },
    },
    select: { transferDate: true, amountMinor: true, currency: true, sender: true, title: true },
  });
  return rows
    .map((row) => {
      // The column's CHECK keeps every amount a positive safe integer.
      const amount = moneyFromMinorUnits(Number(row.amountMinor));
      if (!amount.ok) throw new Error(amount.error);
      return transferMatchKey({
        transferDate: calendarDateFromDb(row.transferDate),
        amount: amount.value,
        currency: parseCurrency(row.currency),
        sender: row.sender,
        title: row.title,
      });
    })
    .sort();
}
