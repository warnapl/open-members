import "server-only";
import { duesLedger, type CalendarDate } from "@open-members/core";
import { DuesDataError, loadMemberDues } from "@/features/dues/queries";
import { calendarDateFromDb } from "@/features/transfers/dates";
import { db } from "@/server/db";
import type { MemberContext } from "@/server/org-context";

/** What the card on the Member panel home shows (member card spec, PR 2). No email (D08). */
export interface OwnCard {
  membershipNumber: number;
  firstName: string;
  lastName: string;
  /** `null`: no dues year is fully paid from the start year (R06). */
  paidThrough: CalendarDate | null;
}

/**
 * The signed-in Member's own card. It takes only the guard's context, never an id, so no
 * request can name another Member; the `userId` filter is defence in depth on top of
 * `memberId`, as in `getOwnDetails`. The profile, the Allocations and the Rates come from one
 * snapshot, so a Settlement committing meanwhile shows entirely or not at all (E4). The
 * Allocations and Rates come through the shared `loadMemberDues` (members-list spec,
 * section 2). The date is the core ledger's `paidThrough`; nothing here counts years. Never
 * add `"use cache"`: this is personal data, and a new Settlement must show on the next load.
 * A configuration or data error throws its code only (E2).
 *
 * Returns null when the profile was unlinked, deleted or relinked between the guard and this
 * query; the page then calls `notFound()` (E1).
 */
export async function getOwnCard(ctx: MemberContext): Promise<OwnCard | null> {
  return db.$transaction(
    async (tx): Promise<OwnCard | null> => {
      const profile = await tx.memberProfile.findFirst({
        where: { organizationId: ctx.organizationId, id: ctx.memberId, userId: ctx.userId },
        select: {
          id: true,
          membershipNumber: true,
          firstName: true,
          lastName: true,
          duesStartDate: true,
        },
      });
      if (!profile) return null;

      const { rates, dues } = await loadMemberDues(ctx, tx, [
        { id: profile.id, duesStartDate: calendarDateFromDb(profile.duesStartDate) },
      ]);
      const member = dues.get(profile.id);
      if (!member) throw new Error("loadMemberDues left out the listed Member.");
      const ledger = duesLedger(member, rates);
      if (!ledger.ok) throw new DuesDataError(ledger.error);

      return {
        membershipNumber: profile.membershipNumber,
        firstName: profile.firstName,
        lastName: profile.lastName,
        paidThrough: ledger.value.paidThrough,
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
