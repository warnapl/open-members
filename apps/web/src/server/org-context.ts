import "server-only";
import { cache } from "react";
import { db } from "./db";
import { serverEnv } from "./env";

/** The role a member profile holds in its Organization. */
export type OrgRole = "member" | "operator";

/**
 * The signed-in member's context, returned by `requireMember()` and `requireOperator()`.
 * Every data function takes it first and filters by `organizationId` (and member queries
 * by `memberId`). This shape is a contract for later stories (#13, #14, #18, #21, #22).
 */
export interface OrgContext {
  organizationId: string;
  userId: string;
  memberId: string;
  role: OrgRole;
}

/**
 * The Organization this deployment serves, resolved from `OPEN_MEMBERS_ORG_SLUG` once per
 * request. A missing row is a configuration error: it throws and logs only
 * `org.not_configured`, and never falls back to another Organization. For SaaS, this is
 * the one place that changes (docs/architecture.md, Organisation context).
 */
export const getConfiguredOrganization = cache(async (): Promise<{ id: string }> => {
  const organization = await db.organization.findUnique({
    where: { slug: serverEnv().OPEN_MEMBERS_ORG_SLUG },
    select: { id: true },
  });
  if (!organization) {
    console.error("org.not_configured");
    throw new Error("org.not_configured");
  }
  return organization;
});

/** The account's member profile in the Organization, or null when it has none there. */
export async function findMemberProfile(
  organizationId: string,
  userId: string,
): Promise<{ id: string; role: OrgRole } | null> {
  return db.memberProfile.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
    select: { id: true, role: true },
  });
}
