import "server-only";
import { cache } from "react";
import { db } from "./db";
import { serverEnv } from "./env";

/**
 * A role in an Organization (operator-without-membership spec, Proposed Solution 3).
 * `member` is derived: an account holds it exactly when it has a member profile there.
 * Every other role is a row in `organization_roles` (its enum `organization_role`). The
 * order of this list is the fixed order of `OrgContext.roles`.
 */
export const ORG_ROLES = ["member", "operator"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

/** A role stored in `organization_roles`; `member` never is (it is the profile). */
export type StoredOrgRole = Exclude<OrgRole, "member">;

/**
 * The signed-in account's context in the configured Organization, returned by
 * `requireOrgContext()` and `requirePermission()`. Every data function takes it first and
 * filters by `organizationId`. `roles` is never empty: it holds `member` exactly when
 * `memberId` is set, followed by the stored roles, in the order of `ORG_ROLES`. An Operator
 * need not be a Member (D37), so `memberId` is null for an Operator without a profile.
 */
export interface OrgContext {
  organizationId: string;
  userId: string;
  roles: readonly OrgRole[];
  memberId: string | null;
}

/**
 * The context of a Member: an account with a member profile in the Organization. Member
 * code (`requireMember()`, `memberAction` handlers, the Member queries) takes this type, so
 * the compiler rejects passing an Operator's context without a profile to it.
 */
export type MemberContext = OrgContext & { memberId: string };

/** Whether the context holds the role. The one way code asks about a role. */
export function hasRole(ctx: OrgContext, role: OrgRole): boolean {
  return ctx.roles.includes(role);
}

/** Narrows a context to a Member's: it has a profile, so it holds `member`. */
export function isMemberContext(ctx: OrgContext): ctx is MemberContext {
  return ctx.memberId !== null;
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
): Promise<{ id: string } | null> {
  return db.memberProfile.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
    select: { id: true },
  });
}

/** The roles the account holds in `organization_roles` of the Organization, in any order. */
export async function findStoredRoles(
  organizationId: string,
  userId: string,
): Promise<StoredOrgRole[]> {
  const rows = await db.organizationRole.findMany({
    where: { organizationId, userId },
    select: { role: true },
  });
  return rows.map((row) => row.role);
}

/**
 * The context's roles from a profile and the stored roles: `member` when there is a
 * profile, then every stored role, in the order of `ORG_ROLES` and without duplicates.
 */
export function orgRoles(hasProfile: boolean, stored: readonly StoredOrgRole[]): OrgRole[] {
  return ORG_ROLES.filter((role) => (role === "member" ? hasProfile : stored.includes(role)));
}
