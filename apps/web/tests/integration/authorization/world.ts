// The two-Organization world of the authorization matrix (operator-only spec, section 4).
// It is rebuilt for every test case, so no state leaks between cases. Data is synthetic.
import { db } from "@/server/db";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOperator,
  buildOrganization,
  buildOrganizationRole,
} from "../builders/organizations";
import { buildTransfer } from "../builders/transfers";
import { buildUserWithPassword } from "../builders/users";

/**
 * Every first name, Transfer Sender and Transfer title in Organization B starts with this,
 * so a B value is recognisable.
 */
export const B_MARKER = "B-";

type Person = Awaited<ReturnType<typeof buildMember>>;
/** An Operator who is not a Member: an account with the `operator` row and no profile. */
type RoleOnlyOperator = Awaited<ReturnType<typeof buildOperator>>;
type Account = Awaited<ReturnType<typeof buildUserWithPassword>>;
type Profile = Person["profile"];
type TransferRecord = Awaited<ReturnType<typeof buildTransfer>>;

export interface OrganizationSide {
  id: string;
  operator: Person;
  member: Person;
  /** Profiles without an account: the records Operator operations act on. */
  rows: Profile[];
  /** Every profile in the Organization, including the cross-Organization accounts' ones. */
  profiles: Profile[];
  /** The Organization's Transfers, in register order (newest date first). */
  transfers: TransferRecord[];
}

export interface World {
  /**
   * The configured Organization (`OPEN_MEMBERS_ORG_SLUG`), with a second Operator who has
   * no member profile (operator-without-membership spec, D37).
   */
  a: OrganizationSide & { operatorWithoutProfile: RoleOnlyOperator };
  b: OrganizationSide;
  /** An Operator in B who is only a Member in A. */
  operatorOfBMemberOfA: Account & { profileInA: Profile; profileInB: Profile };
  /** An Operator in B with no profile in A. */
  operatorOfBWithoutA: Account & { profileInB: Profile };
  /** An Operator in B by the role row only: no profile anywhere, nothing in A (E7). */
  operatorOfBRoleOnly: RoleOnlyOperator;
  /** An account with no profile in any Organization. */
  accountWithoutProfile: Account;
}

/** Removes every row the world owns. Table names are fixed, never input. */
async function clearDatabase(): Promise<void> {
  await db.$executeRawUnsafe(
    "TRUNCATE TABLE allocations, dues_rates, transfers, organization_roles, member_profiles, sessions, accounts, verifications, users, organizations",
  );
}

/** Clears the database and builds Organizations A and B with their people and rows. */
export async function buildWorld(): Promise<World> {
  await clearDatabase();
  const orgA = await buildConfiguredOrganization();
  const orgB = await buildOrganization({ name: `${B_MARKER}Klub` });
  // A currency the core does not support, so a query that read B's Organization row in
  // place of A's would fail (organizationCurrency).
  await db.organization.update({ where: { id: orgB.id }, data: { currency: "EUR" } });

  const a = {
    id: orgA.id,
    operator: await buildMember(orgA.id, { role: "operator", firstName: "Anna" }),
    operatorWithoutProfile: await buildOperator(orgA.id, { name: "Agata" }),
    member: await buildMember(orgA.id, { role: "member", firstName: "Adam" }),
    rows: [
      await buildMemberProfile(orgA.id, { firstName: "Alicja" }),
      await buildMemberProfile(orgA.id, { firstName: "Artur" }),
    ],
    transfers: [
      await buildTransfer(orgA.id, {
        transferDate: "2026-11-02",
        amountMinor: 24_000,
        sender: "Alicja Testowa",
        title: "Składka 2027 Alicja",
      }),
      await buildTransfer(orgA.id, {
        transferDate: "2026-10-15",
        amountMinor: 12_000,
        sender: "Artur Testowy",
        title: "Składka 2026 Artur",
      }),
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
    // Dated later than A's, so a query that ignored the Organization would list them first.
    transfers: [
      await buildTransfer(orgB.id, {
        transferDate: "2026-11-10",
        amountMinor: 36_000,
        sender: `${B_MARKER}Beata Obca`,
        title: `${B_MARKER}Składka Beata`,
      }),
    ],
  };

  const crossAccount = await buildUserWithPassword();
  const operatorOfBMemberOfA = {
    ...crossAccount,
    profileInA: await buildMemberProfile(orgA.id, {
      userId: crossAccount.user.id,
      firstName: "Aleksander",
    }),
    profileInB: await buildMemberProfile(orgB.id, {
      userId: crossAccount.user.id,
      firstName: `${B_MARKER}Aleksander`,
    }),
  };
  await buildOrganizationRole(orgB.id, crossAccount.user.id);

  const outsideAccount = await buildUserWithPassword();
  const operatorOfBWithoutA = {
    ...outsideAccount,
    profileInB: await buildMemberProfile(orgB.id, {
      userId: outsideAccount.user.id,
      firstName: `${B_MARKER}Bożena`,
    }),
  };
  await buildOrganizationRole(orgB.id, outsideAccount.user.id);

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
    operatorOfBRoleOnly: await buildOperator(orgB.id, { name: `${B_MARKER}Bianka` }),
    accountWithoutProfile: await buildUserWithPassword(),
  };
}
