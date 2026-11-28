// Demo seed logic (sign-in spec, "Demo seed contract"). Run it with `npm run db:seed`
// (prisma/seed.ts). Off by default; never run it against a deployment.
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { MAX_SIGN_IN_PASSWORD_LENGTH } from "../src/features/auth/password-policy";
import type { PrismaClient } from "../src/generated/prisma/client";

export const DEMO_ORGANIZATION = { slug: "klub-gumowej-kaczki", name: "Klub Gumowej Kaczki" };

// The demo Organization's one Rate row: the brief's 120 zł, from 2025 (settle-transfer
// spec, Seed and builders). In the Organization's currency, PLN by default.
export const DEMO_DUES_RATE = { validFrom: "2025-01-01", amountMinor: 12_000n } as const;

// Synthetic people (engineering standards, principle 5) on the demo club's own short
// domain, `kaczuszki.club`. The app sends no email, so nothing is ever delivered there.
// Ewa and Kuba are Members: an account and a member profile each, with no stored role.
export const DEMO_MEMBERS = [
  {
    email: "ewa@kaczuszki.club",
    firstName: "Ewa",
    lastName: "Nowak",
    membershipNumber: 1,
    duesStartDate: "2026-01-10",
  },
  {
    email: "kuba@kaczuszki.club",
    firstName: "Kuba",
    lastName: "Wiśniewski",
    membershipNumber: 2,
    duesStartDate: "2026-02-01",
  },
] as const;

// Ola is an Operator only, not a Member (D44): an account with the `operator` role row and
// no member profile, so no membership number, card or dues.
export const DEMO_OPERATOR = {
  email: "skarbnik@kaczuszki.club",
  firstName: "Ola",
  lastName: "Zając",
} as const;

// The settled demo Transfer that seeds before D44 gave Ola's card 31.12.2025 (member card
// spec, PR 2). It is no longer seeded; finding it marks a demo database from before D44.
const PRE_D44_DEMO_TRANSFER = { sender: "OLA ZAJĄC", title: "Składka 2025 i część 2026" };
const PRE_D44_DEMO_EMAILS = [
  "ewa@klub-gumowej-kaczki.example",
  "kuba@klub-gumowej-kaczki.example",
  "skarbnik@klub-gumowej-kaczki.example",
];

/**
 * `legacy`: the demo Organization has a pre-D44 seed account, Ola's old member profile,
 * or her old demo Transfer. `role`: a demo person's stored roles differ.
 */
export type SeedConflictKey = "email" | "number" | "slug" | "legacy" | "role";

/** Existing rows disagree with the demo data. Names the key type, never its value. */
export class SeedConflictError extends Error {
  constructor(readonly keyType: SeedConflictKey) {
    super(`seed.conflict: ${keyType}`);
    this.name = "SeedConflictError";
  }
}

export interface SeedConfig {
  password: string;
}

/** Checks the opt-in before anything connects to the database. */
export function readSeedConfig(env: Record<string, string | undefined>): SeedConfig {
  if (env.OPEN_MEMBERS_ALLOW_DEMO_SEED !== "1") {
    throw new Error(
      "seed.not_allowed: set OPEN_MEMBERS_ALLOW_DEMO_SEED=1 to seed a local demo database.",
    );
  }
  const password = env.OPEN_MEMBERS_DEMO_PASSWORD ?? "";
  if (password.length === 0) {
    throw new Error("seed.no_password: set OPEN_MEMBERS_DEMO_PASSWORD for the demo accounts.");
  }
  if (password.length > MAX_SIGN_IN_PASSWORD_LENGTH) {
    throw new Error(
      `seed.password_too_long: use at most ${MAX_SIGN_IN_PASSWORD_LENGTH} characters.`,
    );
  }
  return { password };
}

export interface SeedResult {
  created: number;
  verified: number;
}

/** A `YYYY-MM-DD` date as `@db.Date` stores it: UTC midnight. */
function dbDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

/** The demo account by email, with its credential accounts. */
function findDemoUser(tx: Tx, email: string) {
  return tx.user.findUnique({
    where: { email },
    include: { accounts: { where: { providerId: "credential" } } },
  });
}

/** Creates an account that signs in with the demo password; returns its id. */
async function createDemoAccount(
  tx: Tx,
  person: { email: string; firstName: string; lastName: string },
  passwordHash: string,
): Promise<string> {
  const userId = randomUUID();
  await tx.user.create({
    data: { id: userId, name: `${person.firstName} ${person.lastName}`, email: person.email },
  });
  await tx.account.create({
    data: {
      id: randomUUID(),
      userId,
      accountId: userId,
      providerId: "credential",
      password: passwordHash,
    },
  });
  return userId;
}

/**
 * Creates the demo Organization, its Rate row, its two Members and its Operator, or verifies
 * that they are already there, in one transaction. Existing rows are never changed: no
 * password reset, no relinking, no role change, no new Rate or start date. Any mismatch
 * aborts everything with `SeedConflictError`. A demo database seeded before D44 answers
 * `legacy` and must be recreated (operator-without-membership spec, Q4).
 */
export async function runDemoSeed(db: PrismaClient, config: SeedConfig): Promise<SeedResult> {
  // Hash once, outside the transaction: hashing is deliberately slow.
  const passwordHash = await hashPassword(config.password);

  return db.$transaction(async (tx) => {
    let organization = await tx.organization.findUnique({
      where: { slug: DEMO_ORGANIZATION.slug },
    });
    if (organization && organization.name !== DEMO_ORGANIZATION.name) {
      throw new SeedConflictError("slug");
    }
    if (organization) await assertNotPreD44(tx, organization.id);
    organization ??= await tx.organization.create({ data: DEMO_ORGANIZATION });
    // Only an Organization with no Rate at all gets one; the migration backfills the rest.
    if ((await tx.duesRate.count({ where: { organizationId: organization.id } })) === 0) {
      await tx.duesRate.create({
        data: {
          organizationId: organization.id,
          validFrom: dbDate(DEMO_DUES_RATE.validFrom),
          amountMinor: DEMO_DUES_RATE.amountMinor,
          currency: organization.currency,
        },
      });
    }

    const result: SeedResult = { created: 0, verified: 0 };
    for (const person of DEMO_MEMBERS) {
      const name = `${person.firstName} ${person.lastName}`;
      const user = await findDemoUser(tx, person.email);
      const profile = await tx.memberProfile.findUnique({
        where: {
          organizationId_membershipNumber: {
            organizationId: organization.id,
            membershipNumber: person.membershipNumber,
          },
        },
      });

      if (!user && !profile) {
        const userId = await createDemoAccount(tx, person, passwordHash);
        await tx.memberProfile.create({
          data: {
            organizationId: organization.id,
            userId,
            membershipNumber: person.membershipNumber,
            firstName: person.firstName,
            lastName: person.lastName,
            duesStartDate: dbDate(person.duesStartDate),
          },
        });
        result.created += 1;
        continue;
      }

      // The number is taken by a profile without this demo account.
      if (!user) throw new SeedConflictError("number");
      // The email exists but is unlinked, linked elsewhere, or has no credential account.
      const credential = user.accounts.find((account) => account.accountId === user.id);
      if (!profile || profile.userId !== user.id || !credential?.password || user.name !== name) {
        throw new SeedConflictError("email");
      }
      // Linked, but the profile's values differ.
      if (profile.firstName !== person.firstName || profile.lastName !== person.lastName) {
        throw new SeedConflictError("number");
      }
      // A demo Member holds no stored role.
      const roles = await tx.organizationRole.count({
        where: { organizationId: organization.id, userId: user.id },
      });
      if (roles > 0) throw new SeedConflictError("role");
      result.verified += 1;
    }

    const operator = await findDemoUser(tx, DEMO_OPERATOR.email);
    if (!operator) {
      const userId = await createDemoAccount(tx, DEMO_OPERATOR, passwordHash);
      await tx.organizationRole.create({
        data: { organizationId: organization.id, userId, role: "operator" },
      });
      result.created += 1;
      return result;
    }
    const credential = operator.accounts.find((account) => account.accountId === operator.id);
    if (
      !credential?.password ||
      operator.name !== `${DEMO_OPERATOR.firstName} ${DEMO_OPERATOR.lastName}`
    ) {
      throw new SeedConflictError("email");
    }
    const roles = await tx.organizationRole.findMany({
      where: { organizationId: organization.id, userId: operator.id },
      select: { role: true },
    });
    if (roles.length !== 1 || roles[0]?.role !== "operator") throw new SeedConflictError("role");
    result.verified += 1;
    return result;
  });
}

/**
 * A demo database seeded before D44 gave Ola a member profile and a settled Transfer, and
 * its demo accounts used the old domain. The seed never changes existing rows, so it stops
 * and asks for the database to be recreated.
 */
async function assertNotPreD44(tx: Tx, organizationId: string): Promise<void> {
  const oldAccount = await tx.user.findFirst({
    where: {
      email: { in: PRE_D44_DEMO_EMAILS },
      OR: [
        { memberProfiles: { some: { organizationId } } },
        { organizationRoles: { some: { organizationId } } },
      ],
    },
    select: { id: true },
  });
  if (oldAccount) throw new SeedConflictError("legacy");
  const olaProfile = await tx.memberProfile.findFirst({
    where: { organizationId, user: { email: DEMO_OPERATOR.email } },
    select: { id: true },
  });
  const olaTransfer = await tx.transfer.findFirst({
    where: { organizationId, ...PRE_D44_DEMO_TRANSFER },
    select: { id: true },
  });
  if (olaProfile || olaTransfer) throw new SeedConflictError("legacy");
}
