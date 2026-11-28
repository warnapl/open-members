// Test-data builders for Organizations and member profiles. Data is synthetic.
import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { buildDuesRate, type DuesRateOverrides } from "./dues-rates";
import { buildUserWithPassword, type UserOverrides } from "./users";

type OrganizationRow = Awaited<ReturnType<typeof db.organization.create>>;
type MemberProfileRow = Awaited<ReturnType<typeof db.memberProfile.create>>;
type OrganizationRoleRow = Awaited<ReturnType<typeof db.organizationRole.create>>;
type UserWithPassword = Awaited<ReturnType<typeof buildUserWithPassword>>;

/** `member` is the profile itself; `operator` also stores the role row. */
export type OrgRoleValue = "member" | "operator";

let nextMembershipNumber = 1;

export interface OrganizationOverrides {
  slug?: string;
  name?: string;
  /**
   * The Organization's one Rate row (settle-transfer spec, Seed and builders): 120 zł from
   * 2026-01-01 by default. `null` creates none, for tests that add their own or need none.
   */
  duesRate?: DuesRateOverrides | null;
}

/** Inserts an Organization with a unique slug unless one is given, and its Rate row. */
export async function buildOrganization(
  overrides: OrganizationOverrides = {},
): Promise<OrganizationRow> {
  const organization = await db.organization.create({
    data: {
      slug: overrides.slug ?? `org-${randomUUID()}`,
      name: overrides.name ?? "Klub Testowy",
    },
  });
  if (overrides.duesRate !== null) {
    await buildDuesRate(organization.id, overrides.duesRate);
  }
  return organization;
}

export interface MemberProfileOverrides {
  userId?: string | null;
  membershipNumber?: number;
  firstName?: string;
  lastName?: string;
  /** `YYYY-MM-DD`; 2026-01-01 by default. */
  duesStartDate?: string;
}

/** Inserts a MemberProfile in the Organization. Without `userId` it has no account. */
export async function buildMemberProfile(
  organizationId: string,
  overrides: MemberProfileOverrides = {},
): Promise<MemberProfileRow> {
  return db.memberProfile.create({
    data: {
      organizationId,
      userId: overrides.userId ?? null,
      membershipNumber: overrides.membershipNumber ?? nextMembershipNumber++,
      firstName: overrides.firstName ?? "Test",
      lastName: overrides.lastName ?? "Member",
      duesStartDate: new Date(`${overrides.duesStartDate ?? "2026-01-01"}T00:00:00Z`),
    },
  });
}

/** Inserts a stored role row (`organization_roles`) for the account in the Organization. */
export async function buildOrganizationRole(
  organizationId: string,
  userId: string,
  role: OrganizationRoleRow["role"] = "operator",
): Promise<OrganizationRoleRow> {
  return db.organizationRole.create({ data: { organizationId, userId, role } });
}

/**
 * An account that can sign in, with a profile in the Organization. `role: "operator"` also
 * stores the `operator` role row, so the account is an Operator who is also a Member.
 */
export async function buildMember(
  organizationId: string,
  overrides: UserOverrides & { password?: string; role?: OrgRoleValue } & Omit<
      MemberProfileOverrides,
      "userId"
    > = {},
): Promise<UserWithPassword & { profile: MemberProfileRow }> {
  const { role, membershipNumber, firstName, lastName, duesStartDate, ...userOverrides } =
    overrides;
  const account = await buildUserWithPassword(userOverrides);
  const profile = await buildMemberProfile(organizationId, {
    userId: account.user.id,
    membershipNumber,
    firstName,
    lastName,
    duesStartDate,
  });
  if (role === "operator") await buildOrganizationRole(organizationId, account.user.id);
  return { ...account, profile };
}

/**
 * An Operator who is not a Member (D37): an account that can sign in, with the `operator`
 * role row in the Organization and no member profile there.
 */
export async function buildOperator(
  organizationId: string,
  overrides: UserOverrides & { password?: string } = {},
): Promise<UserWithPassword & { role: OrganizationRoleRow }> {
  const account = await buildUserWithPassword(overrides);
  const role = await buildOrganizationRole(organizationId, account.user.id);
  return { ...account, role };
}

/** Inserts the Organization that `OPEN_MEMBERS_ORG_SLUG` names for this test run. */
export async function buildConfiguredOrganization(
  overrides: Pick<OrganizationOverrides, "duesRate"> = {},
): Promise<OrganizationRow> {
  return buildOrganization({
    ...overrides,
    slug: process.env.OPEN_MEMBERS_ORG_SLUG,
    name: "Klub Testowy",
  });
}
