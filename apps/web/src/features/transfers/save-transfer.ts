import "server-only";
import { db } from "@/server/db";
import type { ActionResult } from "@/server/action-wrappers";
import type { OrgContext } from "@/server/org-context";
import { safeErrorLabel } from "@/server/safe-error";
import { calendarDateToDb, todayInWarsaw } from "./dates";
import { organizationCurrency } from "./queries";
import { checkTransfer, type TransferFields } from "./schemas";

/** The new Transfer's id, or the result its action returns instead. */
export type InsertedTransfer =
  { ok: true; id: string } | { ok: false; result: ActionResult<never> };

/**
 * Stage 2 of the add form and the insert, shared by `createTransferAction` and
 * `createTransferAndSettleAction` (settle-transfer spec, section 4). Saves one Transfer
 * typed in by an Operator, unsettled, in the caller's Organization. `action` names the
 * caller in the safe failure log.
 */
export async function insertTransfer(
  ctx: OrgContext,
  fields: TransferFields,
  action: string,
): Promise<InsertedTransfer> {
  // Throws for a currency missing from the core's table (E18): a configuration error.
  const currency = await organizationCurrency(ctx);
  const checked = checkTransfer(fields, currency, todayInWarsaw());
  if (!checked.ok) {
    return { ok: false, result: { ok: false, formErrors: [], fieldErrors: checked.fieldErrors } };
  }
  const transfer = checked.value;

  try {
    const { id } = await db.transfer.create({
      data: {
        organizationId: ctx.organizationId,
        transferDate: calendarDateToDb(transfer.transferDate),
        amountMinor: BigInt(transfer.amount),
        currency: transfer.currency,
        sender: transfer.sender,
        title: transfer.title,
      },
      select: { id: true },
    });
    return { ok: true, id };
  } catch (error) {
    // A database message can quote the row, and so the Sender and the title: log only
    // the event, the action and the error's name and code (add-transfer spec, section 3).
    console.error({ event: "transfer.save_failed", action, error: safeErrorLabel(error) });
    return { ok: false, result: { ok: false, error: "transfer.save_failed" } };
  }
}
