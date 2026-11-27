import "server-only";
import type { ActionResult } from "@/server/action-wrappers";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { safeErrorLabel } from "@/server/safe-error";
import { registerPageOf, registerPosition } from "./queries";
import type { DeleteTransferInput } from "./schemas";

// The deletion of one Transfer and its Allocations (edit-transfer spec, section 4,
// "Deletion"). One transaction at the default ReadCommitted level: claim the version, find
// the register page, delete the Allocations, delete the Transfer. A hard delete: the app
// keeps no trace of it (D26).

/** The register page the Transfer was on, or the result its action returns instead. */
export type DeletedTransfer =
  { ok: true; page: number } | { ok: false; result: ActionResult<never> };

/**
 * Deletes one Transfer of the caller's Organization, with every Allocation it has, at the
 * version its confirmation page showed. A Settlement bumps the version, so a page that listed
 * other Allocations can never delete Allocations it did not show. `action` names the caller
 * in the safe failure log.
 */
export async function deleteTransfer(
  ctx: OrgContext,
  input: DeleteTransferInput,
  action: string,
): Promise<DeletedTransfer> {
  const organizationId = ctx.organizationId;
  const id = input.transferId;

  try {
    return await db.$transaction(async (tx): Promise<DeletedTransfer> => {
      // Step 1, the claim: locks the row, so a concurrent Settlement or correction of this
      // Transfer waits and then fails its own version check.
      const claimed = await tx.transfer.updateMany({
        where: { organizationId, id, version: input.version },
        data: { version: { increment: 1 } },
      });
      if (claimed.count !== 1) {
        // Nothing was written, so returning commits nothing.
        const exists = await tx.transfer.count({ where: { organizationId, id } });
        return {
          ok: false,
          result: { ok: false, error: exists ? "transfer.stale" : "transfer.not_found" },
        };
      }

      // Step 2: the page it was on, in the register's order.
      const transfer = await tx.transfer.findFirstOrThrow({
        where: { organizationId, id },
        select: { id: true, transferDate: true, createdAt: true },
      });
      const page = registerPageOf(await registerPosition(tx, organizationId, transfer));

      // Step 3: the Allocations first; their foreign key is RESTRICT, so the Transfer could
      // not go before them.
      await tx.allocation.deleteMany({ where: { organizationId, transferId: id } });
      await tx.transfer.deleteMany({ where: { organizationId, id } });
      return { ok: true, page };
    });
  } catch (error) {
    // A database message can quote the row: log only the event, the action and the error's
    // name and code (edit-transfer spec, section 4, Safe failure).
    console.error({ event: "transfer.delete_failed", action, error: safeErrorLabel(error) });
    return { ok: false, result: { ok: false, error: "transfer.delete_failed" } };
  }
}
