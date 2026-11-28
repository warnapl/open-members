import "server-only";
import { db } from "@/server/db";
import type { MemberContext } from "@/server/org-context";

/** What the Member panel's Details page shows. The email is the login email (`User.email`). */
export interface OwnDetails {
  email: string;
  firstName: string;
  lastName: string;
}

/**
 * The signed-in Member's own details. It takes only the guard's context, never an id, so no
 * request can name another Member (member-details spec, AC3). The `userId` filter is defence
 * in depth on top of `memberId`. Never add `"use cache"`: this is personal data.
 *
 * Returns null when the profile was unlinked, deleted or relinked to another account between
 * the guard and this query; the page then calls `notFound()`.
 */
export async function getOwnDetails(ctx: MemberContext): Promise<OwnDetails | null> {
  const row = await db.memberProfile.findFirst({
    where: { organizationId: ctx.organizationId, id: ctx.memberId, userId: ctx.userId },
    select: { firstName: true, lastName: true, user: { select: { email: true } } },
  });
  if (!row?.user) return null;
  return { email: row.user.email, firstName: row.firstName, lastName: row.lastName };
}
