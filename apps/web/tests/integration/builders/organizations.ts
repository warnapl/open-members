// Test-data builders for Organizations and member profiles. Data is synthetic.
import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { buildUserWithPassword, type UserOverrides } from "./users";

type OrganizationRow = Awaited<ReturnType<typeof db.organization.create>>;
type MemberProfileRow = Awaited<ReturnType<typeof db.memberProfile.create>>;
type UserWithPassword = Awaited<ReturnType<typeof buildUserWithPassword>>;

export type OrgRoleValue = MemberProfileRow["role"];

let nextMembershipNumber = 1;

/** Inserts an Organization with a unique slug unless one is given. */
export async function buildOrganization(
  overrides: { slug?: string; name?: string } = {},
): Promise<OrganizationRow> {
  return db.organization.create({
    data: {
      slug: overrides.slug ?? `org-${randomUUID()}`,
      name: overrides.name ?? "Klub Testowy",
    },
  });
}

export interface MemberProfileOverrides {
  userId?: string | null;
  role?: OrgRoleValue;
  membershipNumber?: number;
  firstName?: string;
  lastName?: string;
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
      role: overrides.role ?? "member",
      membershipNumber: overrides.membershipNumber ?? nextMembershipNumber++,
      firstName: overrides.firstName ?? "Test",
      lastName: overrides.lastName ?? "Member",
    },
  });
}

/** An account that can sign in, with a profile and role in the Organization. */
export async function buildMember(
  organizationId: string,
  overrides: UserOverrides & { password?: string } & Omit<MemberProfileOverrides, "userId"> = {},
): Promise<UserWithPassword & { profile: MemberProfileRow }> {
  const { role, membershipNumber, firstName, lastName, ...userOverrides } = overrides;
  const account = await buildUserWithPassword(userOverrides);
  const profile = await buildMemberProfile(organizationId, {
    userId: account.user.id,
    role,
    membershipNumber,
    firstName,
    lastName,
  });
  return { ...account, profile };
}

/** Inserts the Organization that `OPEN_MEMBERS_ORG_SLUG` names for this test run. */
export async function buildConfiguredOrganization(): Promise<OrganizationRow> {
  return buildOrganization({ slug: process.env.OPEN_MEMBERS_ORG_SLUG, name: "Klub Testowy" });
}
