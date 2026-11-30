"use server";

import { redirect } from "next/navigation";
import { settleQueueHref, transferSettledHref } from "@/features/transfers/routes";
import { operatorAction, type ActionResult } from "@/server/action-wrappers";
import { saveSettlement } from "./save-settlement";
import { settleTransferInputSchema } from "./schemas";

/**
 * Saves the Settlement of one unsettled Transfer of the caller's Organization, all or
 * nothing. With `then=next` it then opens the next unsettled Transfer after the saved one
 * (#87); otherwise it redirects to the register page that holds it (settle-transfer spec,
 * Q5). Returns a result only on a refusal, invalid input or a failed save; nothing is saved
 * then, and nothing moves on.
 */
export const settleTransferAction = operatorAction(
  "settleTransferAction",
  settleTransferInputSchema,
  async (ctx, input): Promise<ActionResult<never>> => {
    const saved = await saveSettlement(ctx, input, "settleTransferAction");
    if (!saved.ok) return saved.result;
    // Outside the transaction and the safe failure handling, as in #15.
    redirect(
      input.then === "next"
        ? settleQueueHref(saved.cursor, true)
        : transferSettledHref(input.transferId),
    );
  },
);
