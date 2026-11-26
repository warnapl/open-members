"use server";

import { redirect } from "next/navigation";
import { operatorAction, type ActionResult } from "@/server/action-wrappers";
import { transferSavedHref } from "./routes";
import { insertTransfer } from "./save-transfer";
import { createTransferInputSchema } from "./schemas";

/**
 * Saves one Transfer typed in by an Operator, unsettled, in the caller's Organization,
 * then redirects to the register page that holds it (add-transfer spec, Q14). Returns a
 * result only on a refusal, invalid input or a failed save.
 */
export const createTransferAction = operatorAction(
  "createTransferAction",
  createTransferInputSchema,
  async (ctx, fields): Promise<ActionResult<never>> => {
    const inserted = await insertTransfer(ctx, fields, "createTransferAction");
    if (!inserted.ok) return inserted.result;
    // Outside the save's failure handling, so the redirect is never caught as a failed save.
    redirect(transferSavedHref(inserted.id));
  },
);
