"use server";

import { redirect } from "next/navigation";
import {
  settleAfterSettledHref,
  settleQueueDoneHref,
  settleQueueHref,
  transferSettledHref,
} from "@/features/transfers/routes";
import { operatorAction, type ActionResult } from "@/server/action-wrappers";
import type { OrgContext } from "@/server/org-context";
import { safeErrorLabel } from "@/server/safe-error";
import { resolveSettleQueue } from "./queries";
import { saveSettlement } from "./save-settlement";
import { settleTransferInputSchema } from "./schemas";

/**
 * Where „Zapisz i przejdź do następnego” goes after a save (#87): the next unsettled Transfer
 * after the saved one, by the resolver's own rule (`resolveSettleQueue`), or the completion
 * state when none is left. Never the resolver itself: see `settleQueueHref`. If the lookup
 * fails, the save stands and the resolver decides on a full load.
 */
async function nextAfterSaveHref(ctx: OrgContext, cursor: string): Promise<string> {
  try {
    const step = await resolveSettleQueue(ctx, cursor);
    return step.kind === "next"
      ? settleAfterSettledHref(step.transferId)
      : settleQueueDoneHref(true);
  } catch (error) {
    // A label only, never the database message (no PII or input in logs).
    console.error({ event: "settlement.next_lookup_failed", error: safeErrorLabel(error) });
  }
  return settleQueueHref(cursor, true);
}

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
        ? await nextAfterSaveHref(ctx, saved.cursor)
        : transferSettledHref(input.transferId),
    );
  },
);
