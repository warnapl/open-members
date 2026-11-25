// The two-Organization world of the authorization matrix (operator-only spec, section 4).
// It is rebuilt for every test case, so no state leaks between cases. Data is synthetic.
import { db } from "@/server/db";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOrganization,
} from "../builders/organizations";
import { buildUserWithPassword } from "../builders/users";

/** Every first name in Organization B starts with this, so a B value is recognisable. */
export const B_MARKER = "B-";

type Person = Awaited<ReturnType<typeof buildMember>>;
type Account = Awaited<ReturnType<typeof buildUserWithPassword>>;
type Profile = Person["profile"];

export interface OrganizationSide {
  id: string;
  operator: Person;
  member: Person;
  /** Profiles without an account: the records Operator operations act on. */
  rows: Profile[];
  /** Every profile in the Organization, including the cross-Organization accounts' ones. */
  profiles: Profile[];
}

export interface World {
  /** The configured Organization (`OPEN_MEMBERS_ORG_SLUG`). */
  a: OrganizationSide;
  b: OrganizationSide;
  /** An Operator in B who is only a Member in A. */
  operatorOfBMemberOfA: Account & { profileInA: Profile; profileInB: Profile };
  /** An Operator in B with no profile in A. */
  operatorOfBWithoutA: Account & { profileInB: Profile };
  /** An account with no profile in any Organization. */
  accountWithoutProfile: Account;
}

/** Removes every row the world owns. Table names are fixed, never input. */
async function clearDatabase(): Promise<void> {
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE transfers, member_profiles, sessions, accounts, verifications, users, organizations",
  );
}

/** Clears the database and builds Organizations A and B with their people and rows. */
export async function buildWorld(): Promise<World> {
  await clearDatabase();
  const orgA = await buildConfiguredOrganization();
  const orgB = await buildOrganization({ name: `${B_MARKER}Klub` });

  const a = {
    id: orgA.id,
    operator: await buildMember(orgA.id, { role: "operator", firstName: "Anna" }),
    member: await buildMember(orgA.id, { role: "member", firstName: "Adam" }),
    rows: [
      await buildMemberProfile(orgA.id, { firstName: "Alicja" }),
      await buildMemberProfile(orgA.id, { firstName: "Artur" }),
    ],
  };
  const b = {
    id: orgB.id,
    operator: await buildMember(orgB.id, { role: "operator", firstName: `${B_MARKER}Bogna` }),
    member: await buildMember(orgB.id, { role: "member", firstName: `${B_MARKER}Bartek` }),
    rows: [
      await buildMemberProfile(orgB.id, { firstName: `${B_MARKER}Beata` }),
      await buildMemberProfile(orgB.id, { firstName: `${B_MARKER}Bruno` }),
    ],
  };

  const crossAccount = await buildUserWithPassword();
  const operatorOfBMemberOfA = {
    ...crossAccount,
    profileInA: await buildMemberProfile(orgA.id, {
      userId: crossAccount.user.id,
      role: "member",
      firstName: "Aleksander",
    }),
    profileInB: await buildMemberProfile(orgB.id, {
      userId: crossAccount.user.id,
      role: "operator",
      firstName: `${B_MARKER}Aleksander`,
    }),
  };

  const outsideAccount = await buildUserWithPassword();
  const operatorOfBWithoutA = {
    ...outsideAccount,
    profileInB: await buildMemberProfile(orgB.id, {
      userId: outsideAccount.user.id,
      role: "operator",
      firstName: `${B_MARKER}Bożena`,
    }),
  };

  // Code-unit order, which matches PostgreSQL's order for lowercase uuid text.
  const byId = (left: Profile, right: Profile) => (left.id < right.id ? -1 : 1);
  return {
    a: {
      ...a,
      profiles: [
        a.operator.profile,
        a.member.profile,
        ...a.rows,
        operatorOfBMemberOfA.profileInA,
      ].sort(byId),
    },
    b: {
      ...b,
      profiles: [
        b.operator.profile,
        b.member.profile,
        ...b.rows,
        operatorOfBMemberOfA.profileInB,
        operatorOfBWithoutA.profileInB,
      ].sort(byId),
    },
    operatorOfBMemberOfA,
    operatorOfBWithoutA,
    accountWithoutProfile: await buildUserWithPassword(),
  };
}
