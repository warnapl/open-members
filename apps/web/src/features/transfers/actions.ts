"use server";

import { redirect } from "next/navigation";
import { operatorAction, type ActionResult } from "@/server/action-wrappers";
import { db } from "@/server/db";
import { safeErrorLabel } from "@/server/safe-error";
import { calendarDateToDb, todayInWarsaw } from "./dates";
import { organizationCurrency } from "./queries";
import { transferSavedHref } from "./routes";
import { checkTransfer, createTransferInputSchema } from "./schemas";

/**
 * Saves one Transfer typed in by an Operator, unsettled, in the caller's Organization,
 * then redirects to the register page that holds it (add-transfer spec, Q14). Returns a
 * result only on a refusal, invalid input or a failed save.
 */
export const createTransferAction = operatorAction(
  "createTransferAction",
  createTransferInputSchema,
  async (ctx, fields): Promise<ActionResult<never>> => {
    // Throws for a currency missing from the core's table (E18): a configuration error.
    const currency = await organizationCurrency(ctx);
    const checked = checkTransfer(fields, currency, todayInWarsaw());
    if (!checked.ok) return { ok: false, formErrors: [], fieldErrors: checked.fieldErrors };
    const transfer = checked.value;

    let id: string;
    try {
      ({ id } = await db.transfer.create({
        data: {
          organizationId: ctx.organizationId,
          transferDate: calendarDateToDb(transfer.transferDate),
          amountMinor: BigInt(transfer.amount),
          currency: transfer.currency,
          sender: transfer.sender,
          title: transfer.title,
        },
        select: { id: true },
      }));
    } catch (error) {
      // A database message can quote the row, and so the Sender and the title: log only
      // the event, the action and the error's name and code (spec, section 3).
      console.error({
        event: "transfer.save_failed",
        action: "createTransferAction",
        error: safeErrorLabel(error),
      });
      return { ok: false, error: "transfer.save_failed" };
    }

    // Outside the try, so the redirect is never caught as a failed save.
    redirect(transferSavedHref(id));
  },
);
