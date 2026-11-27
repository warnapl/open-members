import "server-only";
import type { ActionResult } from "@/server/action-wrappers";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { safeErrorLabel } from "@/server/safe-error";
import { calendarDateToDb, todayInWarsaw } from "./dates";
import type { TransferActionErrorCode } from "./messages";
import { parseCurrency } from "./queries";
import { checkTransfer, type CorrectTransferInput } from "./schemas";

// The correction of one unsettled Transfer (edit-transfer spec, section 4, "Correction").
// One transaction: classify, check under #15's rules in the stored currency, then one
// conditional update that bumps `version`. Nothing is written on any refusal.

export type CorrectedTransfer = { ok: true } | { ok: false; result: ActionResult<never> };

type Refusal = Extract<
  TransferActionErrorCode,
  "transfer.not_found" | "transfer.settled" | "transfer.stale"
>;

const refused = (error: Refusal): CorrectedTransfer => ({
  ok: false,
  result: { ok: false, error },
});

/**
 * Corrects one unsettled Transfer of the caller's Organization at the version its form
 * showed. Returns the result its action gives back when nothing was saved: a refusal, the
 * field errors of #15's rules, or `transfer.correct_failed`. `action` names the caller in the
 * safe failure log. The currency is never written.
 */
export async function correctTransfer(
  ctx: OrgContext,
  input: CorrectTransferInput,
  action: string,
): Promise<CorrectedTransfer> {
  const organizationId = ctx.organizationId;
  const id = input.transferId;
  const today = todayInWarsaw();

  try {
    return await db.$transaction(async (tx): Promise<CorrectedTransfer> => {
      // Step 1: the stored currency never changes, so this read needs no lock; the update
      // below re-checks the settled state.
      const current = await tx.transfer.findFirst({
        where: { organizationId, id },
        select: { currency: true, _count: { select: { allocations: true } } },
      });
      if (!current) return refused("transfer.not_found");
      // Before any field check, so a settled Transfer never shows field errors.
      if (current._count.allocations > 0) return refused("transfer.settled");

      // Step 2: #15's rules, in the Transfer's own currency (ADR-0004).
      const checked = checkTransfer(input, parseCurrency(current.currency), today);
      if (!checked.ok) {
        return {
          ok: false,
          result: { ok: false, formErrors: [], fieldErrors: checked.fieldErrors },
        };
      }
      const transfer = checked.value;

      // Step 3: one statement, so the version and settled checks hold at the write.
      const updated = await tx.transfer.updateMany({
        where: { organizationId, id, version: input.version, allocations: { none: {} } },
        data: {
          transferDate: calendarDateToDb(transfer.transferDate),
          amountMinor: BigInt(transfer.amount),
          sender: transfer.sender,
          title: transfer.title,
          version: { increment: 1 },
        },
      });
      if (updated.count === 1) return { ok: true };

      // Step 4: nothing was updated; tell the cases apart.
      const after = await tx.transfer.findFirst({
        where: { organizationId, id },
        select: { _count: { select: { allocations: true } } },
      });
      if (!after) return refused("transfer.not_found");
      return refused(after._count.allocations > 0 ? "transfer.settled" : "transfer.stale");
    });
  } catch (error) {
    // A database message can quote the row: log only the event, the action and the error's
    // name and code (edit-transfer spec, section 4, Safe failure).
    console.error({ event: "transfer.correct_failed", action, error: safeErrorLabel(error) });
    return { ok: false, result: { ok: false, error: "transfer.correct_failed" } };
  }
}
