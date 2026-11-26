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

// Synthetic people on a reserved `.example` domain (engineering standards, principle 5).
export const DEMO_PEOPLE = [
  {
    email: "ewa@klub-gumowej-kaczki.example",
    firstName: "Ewa",
    lastName: "Nowak",
    membershipNumber: 1,
    role: "member",
    duesStartDate: "2026-01-10",
  },
  {
    email: "kuba@klub-gumowej-kaczki.example",
    firstName: "Kuba",
    lastName: "Wiśniewski",
    membershipNumber: 2,
    role: "member",
    duesStartDate: "2026-02-01",
  },
  {
    email: "skarbnik@klub-gumowej-kaczki.example",
    firstName: "Ola",
    lastName: "Zając",
    membershipNumber: 3,
    role: "operator",
    duesStartDate: "2025-01-15",
  },
] as const;

export type SeedConflictKey = "email" | "number" | "slug";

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

/**
 * Creates the demo Organization, its Rate row and people, or verifies that they are
 * already there, in one transaction. Existing rows are never changed: no password reset,
 * no relinking, no role change, no new Rate or start date (an existing demo database keeps
 * its backfilled values). Any mismatch aborts everything with `SeedConflictError`.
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
    for (const person of DEMO_PEOPLE) {
      const name = `${person.firstName} ${person.lastName}`;
      const user = await tx.user.findUnique({
        where: { email: person.email },
        include: { accounts: { where: { providerId: "credential" } } },
      });
      const profile = await tx.memberProfile.findUnique({
        where: {
          organizationId_membershipNumber: {
            organizationId: organization.id,
            membershipNumber: person.membershipNumber,
          },
        },
      });

      if (!user && !profile) {
        const userId = randomUUID();
        await tx.user.create({ data: { id: userId, name, email: person.email } });
        await tx.account.create({
          data: {
            id: randomUUID(),
            userId,
            accountId: userId,
            providerId: "credential",
            password: passwordHash,
          },
        });
        await tx.memberProfile.create({
          data: {
            organizationId: organization.id,
            userId,
            role: person.role,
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
      // Linked, but the profile's values differ (for example the role).
      if (
        profile.role !== person.role ||
        profile.firstName !== person.firstName ||
        profile.lastName !== person.lastName
      ) {
        throw new SeedConflictError("number");
      }
      result.verified += 1;
    }
    return result;
  });
}
