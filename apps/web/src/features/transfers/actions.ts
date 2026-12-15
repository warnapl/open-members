"use server";

import { redirect } from "next/navigation";
import { operatorAction, type ActionResult } from "@/server/action-wrappers";
import { correctTransfer } from "./correct-transfer";
import { deleteTransfer } from "./delete-transfer";
import {
  settleHref,
  transferCorrectedHref,
  transferDeletedHref,
  transferSavedHref,
} from "./routes";
import { insertTransfer } from "./save-transfer";
import {
  correctTransferInputSchema,
  createTransferInputSchema,
  deleteTransferInputSchema,
} from "./schemas";

/**
 * Saves one Transfer typed in by an Operator, unsettled, in the caller's Organization,
 * then redirects to the register page that holds it (add-transfer spec, Q14). Returns a
 * result only on a refusal, invalid input or a failed save.
 */
export const createTransferAction = operatorAction(
  "createTransferAction",
  ["transfers.create"],
  createTransferInputSchema,
  async (ctx, fields): Promise<ActionResult<never>> => {
    const inserted = await insertTransfer(ctx, fields, "createTransferAction");
    if (!inserted.ok) return inserted.result;
    // Outside the save's failure handling, so the redirect is never caught as a failed save.
    redirect(transferSavedHref(inserted.id));
  },
);

/**
 * „Zapisz i rozlicz”: saves the Transfer exactly as `createTransferAction` does, then opens
 * its settle screen with the arrival notice (settle-transfer spec, section 4; P11). The
 * Transfer stays saved whatever happens on the settle screen (D16).
 */
export const createTransferAndSettleAction = operatorAction(
  "createTransferAndSettleAction",
  ["transfers.create", "transfers.settle"],
  createTransferInputSchema,
  async (ctx, fields): Promise<ActionResult<never>> => {
    const inserted = await insertTransfer(ctx, fields, "createTransferAndSettleAction");
    if (!inserted.ok) return inserted.result;
    redirect(settleHref(inserted.id, "new"));
  },
);

/**
 * Corrects an unsettled Transfer of the caller's Organization under #15's rules, at the
 * version the form showed, then redirects to the register page that holds it (edit-transfer
 * spec, section 4). A settled, changed or missing Transfer is refused and nothing is written.
 */
export const correctTransferAction = operatorAction(
  "correctTransferAction",
  ["transfers.edit"],
  correctTransferInputSchema,
  async (ctx, input): Promise<ActionResult<never>> => {
    const corrected = await correctTransfer(ctx, input, "correctTransferAction");
    if (!corrected.ok) return corrected.result;
    // Outside the transaction and the safe failure handling, as in #15.
    redirect(transferCorrectedHref(input.transferId));
  },
);

/**
 * Deletes a Transfer of the caller's Organization and all its Allocations, at the version
 * its confirmation page showed, then redirects to the register page it was on with the
 * deleted notice (edit-transfer spec, section 4). A changed or missing Transfer is refused and
 * nothing is deleted.
 */
export const deleteTransferAction = operatorAction(
  "deleteTransferAction",
  ["transfers.delete"],
  deleteTransferInputSchema,
  async (ctx, input): Promise<ActionResult<never>> => {
    const deleted = await deleteTransfer(ctx, input, "deleteTransferAction");
    if (!deleted.ok) return deleted.result;
    redirect(transferDeletedHref(deleted.page));
  },
);
