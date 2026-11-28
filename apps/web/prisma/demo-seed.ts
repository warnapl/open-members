// Demo seed logic (sign-in spec, "Demo seed contract"). Run it with `npm run db:seed`
// (prisma/seed.ts). Off by default; never run it against a deployment.
import { randomUUID } from "node:crypto";
import {
  calendarDateFromIso,
  currencyFromCode,
  duesYearFromNumber,
  lastAllocatableYear,
  memberId,
  moneyFromMinorUnits,
  organizationId,
  rateSchedule,
  settleTransfer,
  transferId,
  type Allocation,
  type CalendarDate,
  type CurrencyCode,
  type Money,
  type ProposedAllocation,
} from "@open-members/core";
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

// Ola's one settled demo Transfer (member card spec, PR 2, "Demo seed"): 2025 fully paid and
// part of 2026, so her card shows 31.12.2025. Ewa's and Kuba's dues stay untouched for the
// live demo scene (#25). Its identity is the title and Sender within the demo Organization.
export const DEMO_SETTLEMENT = {
  membershipNumber: 3,
  transferDate: "2026-01-20",
  amountMinor: 18_000,
  sender: "OLA ZAJĄC",
  title: "Składka 2025 i część 2026",
  allocations: [
    { duesYear: 2025, amountMinor: 12_000 },
    { duesYear: 2026, amountMinor: 6_000 },
  ],
} as const;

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
  /**
   * The core's error codes when Ola's demo Settlement does not fit an existing database
   * (spec, E10): nothing was inserted for it, and the rest of the seed stands.
   */
  settlementSkipped?: string[];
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
 *
 * Then, in its own transaction, Ola's demo Settlement (`DEMO_SETTLEMENT`) is added or found
 * present; one that does not fit is skipped and reported in `settlementSkipped`.
 */
export async function runDemoSeed(db: PrismaClient, config: SeedConfig): Promise<SeedResult> {
  // Hash once, outside the transaction: hashing is deliberately slow.
  const passwordHash = await hashPassword(config.password);

  const people = await db.$transaction(async (tx) => {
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
            membershipNumber: person.membershipNumber,
            firstName: person.firstName,
            lastName: person.lastName,
            duesStartDate: dbDate(person.duesStartDate),
          },
        });
        // Roles are read from organization_roles (operator-without-membership spec).
        if (person.role === "operator") {
          await tx.organizationRole.create({
            data: { organizationId: organization.id, userId, role: "operator" },
          });
        }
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
      const operatorRow = await tx.organizationRole.findUnique({
        where: {
          organizationId_userId_role: {
            organizationId: organization.id,
            userId: user.id,
            role: "operator",
          },
        },
      });
      // Linked, but the profile's values or the stored role differ.
      if (
        (operatorRow !== null) !== (person.role === "operator") ||
        profile.firstName !== person.firstName ||
        profile.lastName !== person.lastName
      ) {
        throw new SeedConflictError("number");
      }
      result.verified += 1;
    }
    return { result, organizationId: organization.id };
  });

  // Apart from the people, so a demo database this Settlement does not fit keeps them.
  const { result } = people;
  const settlement = await seedDemoSettlement(db, people.organizationId);
  if (settlement === "created") result.created += 1;
  else if (settlement === "present") result.verified += 1;
  else result.settlementSkipped = settlement.skipped;
  return result;
}

/** A value the database's checks guarantee; a failure here means a broken database. */
function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

function calendarDate(date: Date | string): CalendarDate {
  const iso = typeof date === "string" ? date : date.toISOString().slice(0, 10);
  return unwrap(calendarDateFromIso(iso));
}

function money(minorUnits: bigint | number): Money {
  return unwrap(moneyFromMinorUnits(Number(minorUnits)));
}

function currency(code: string): CurrencyCode {
  return unwrap(currencyFromCode(code));
}

/**
 * Inserts Ola's demo Transfer with its Allocations in one transaction, decided by the core's
 * `settleTransfer` as the settle action decides, so the seed cannot write what the app would
 * refuse. A Transfer with the same title and Sender in the demo Organization counts as
 * present. A refusal inserts nothing and returns the codes (spec, E10).
 */
async function seedDemoSettlement(
  db: PrismaClient,
  demoOrganizationId: string,
): Promise<"created" | "present" | { skipped: string[] }> {
  return db.$transaction(async (tx) => {
    // Use the same member-row lock as the Operator action. Check for the demo Transfer
    // and read Allocations after acquiring it so both checks see the previous writer's commit.
    const [profile] = await tx.$queryRaw<{ id: string; duesStartDate: Date }[]>`
      SELECT id, dues_start_date AS "duesStartDate"
      FROM member_profiles
      WHERE organization_id = ${demoOrganizationId}::uuid
        AND membership_number = ${DEMO_SETTLEMENT.membershipNumber}
      FOR UPDATE`;
    if (!profile) throw new SeedConflictError("number");

    const existing = await tx.transfer.findFirst({
      where: {
        organizationId: demoOrganizationId,
        title: DEMO_SETTLEMENT.title,
        sender: DEMO_SETTLEMENT.sender,
      },
      select: { id: true },
    });
    if (existing) return "present";

    const organization = await tx.organization.findUniqueOrThrow({
      where: { id: demoOrganizationId },
      select: { currency: true },
    });
    const saved = await tx.allocation.findMany({
      where: { organizationId: demoOrganizationId, memberId: profile.id },
    });
    const rateRows = await tx.duesRate.findMany({ where: { organizationId: demoOrganizationId } });

    const schedule = rateSchedule(
      rateRows.map((row) => ({
        validFrom: calendarDate(row.validFrom),
        rate: money(row.amountMinor),
        currency: currency(row.currency),
      })),
    );
    if (!schedule.ok) return { skipped: [schedule.error] };

    const [identity] = await tx.$queryRaw<{ id: string }[]>`SELECT uuidv7() AS id`;
    if (!identity) throw new Error("seed.transfer_id_missing");
    const ola = memberId(profile.id);
    const transfer = {
      id: transferId(identity.id),
      organizationId: organizationId(demoOrganizationId),
      amount: money(DEMO_SETTLEMENT.amountMinor),
      currency: currency(organization.currency),
    };
    const allocations = saved.map((allocation): Allocation => ({
      transferId: transferId(allocation.transferId),
      memberId: ola,
      duesYear: unwrap(duesYearFromNumber(allocation.duesYear)),
      amount: money(allocation.amountMinor),
      currency: currency(allocation.currency),
      rate: money(allocation.rateMinor),
    }));
    const decided = settleTransfer({
      transfer,
      proposed: DEMO_SETTLEMENT.allocations.map((row): ProposedAllocation => ({
        memberId: ola,
        duesYear: unwrap(duesYearFromNumber(row.duesYear)),
        amount: money(row.amountMinor),
      })),
      members: new Map([
        [
          ola,
          {
            memberId: ola,
            organizationId: transfer.organizationId,
            duesStartDate: calendarDate(profile.duesStartDate),
            allocations,
          },
        ],
      ]),
      rates: schedule.value,
      lastYear: lastAllocatableYear(calendarDate(DEMO_SETTLEMENT.transferDate)),
    });
    if (!decided.ok) return { skipped: [...new Set(decided.error.map((issue) => issue.code))] };

    await tx.transfer.create({
      data: {
        id: transfer.id,
        organizationId: demoOrganizationId,
        transferDate: dbDate(DEMO_SETTLEMENT.transferDate),
        amountMinor: BigInt(DEMO_SETTLEMENT.amountMinor),
        currency: transfer.currency,
        sender: DEMO_SETTLEMENT.sender,
        title: DEMO_SETTLEMENT.title,
      },
    });
    await tx.allocation.createMany({
      data: decided.value.allocations.map((allocation) => ({
        organizationId: demoOrganizationId,
        transferId: allocation.transferId,
        memberId: allocation.memberId,
        duesYear: allocation.duesYear,
        amountMinor: BigInt(allocation.amount),
        currency: allocation.currency,
        rateMinor: BigInt(allocation.rate),
      })),
    });
    return "created";
  });
}
