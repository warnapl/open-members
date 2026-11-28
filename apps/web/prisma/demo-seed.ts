// Demo seed logic (sign-in spec, "Demo seed contract"; demo self-host spec). Run it with
// `npm run db:seed` (prisma/seed.ts). Off by default; never run it on a deployment that holds
// real data. The Cloudflare demo holds synthetic data only (ADR-0001).
import { randomBytes, randomUUID } from "node:crypto";
import {
  calendarDateFromIso,
  currencyFromCode,
  duesYearFromNumber,
  lastAllocatableYear,
  memberId,
  moneyFromMinorUnits,
  organizationId as toOrganizationId,
  rateSchedule,
  settleTransfer,
  transferId,
  type Allocation,
  type CalendarDate,
  type CurrencyCode,
  type MemberDues,
  type MemberId,
  type ProposedAllocation,
  type RateSchedule,
} from "@open-members/core";
import { hashPassword } from "better-auth/crypto";
import { MAX_SIGN_IN_PASSWORD_LENGTH } from "../src/features/auth/password-policy";
import type { PrismaClient } from "../src/generated/prisma/client";
import {
  DEMO_HISTORY,
  DEMO_MEMBERS,
  DEMO_PROFILES,
  DEMO_ROSTER,
  type DemoHistoryTransfer,
} from "./demo-data";

export { DEMO_HISTORY, DEMO_MEMBERS, DEMO_PROFILES, DEMO_ROSTER };

export const DEMO_ORGANIZATION = { slug: "klub-gumowej-kaczki", name: "Klub Gumowej Kaczki" };

// The demo Organization's one Rate row: the brief's 120 zł, from 2025 (settle-transfer
// spec, Seed and builders). In the Organization's currency, PLN by default.
export const DEMO_DUES_RATE = { validFrom: "2025-01-01", amountMinor: 12_000n } as const;

// Synthetic people (engineering standards, principle 5) on the demo club's own short
// domain, `kaczuszki.club` (D47). The app sends no email, so nothing is ever delivered there.
// Ewa and Kuba (`DEMO_MEMBERS`, prisma/demo-data.ts) are Members: an account and a member
// profile each, with no stored role. #3–#64 (`DEMO_PROFILES`) are profiles without accounts.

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

/**
 * The demo history holds a Settlement the core refuses, or a value the core cannot read: a
 * broken `demo-data.ts`, a programming error. Names the code only, never a value.
 */
export class SeedInvalidHistoryError extends Error {
  constructor(readonly code: string) {
    super(`seed.invalid_history: ${code}`);
    this.name = "SeedInvalidHistoryError";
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
  /** People created: accounts and profiles, each person once. */
  created: number;
  /** People found as the demo expects them. */
  verified: number;
  /** `skipped` when the register already held a Transfer: the seed writes no history then. */
  history: "created" | "skipped";
  /** Transfers in the demo register after the seed: written, or found when skipped. */
  transfers: number;
}

/** Test-only: replaces the demo history, to prove a broken one writes nothing. */
export interface SeedOptions {
  history?: readonly DemoHistoryTransfer[];
}

// About 200 Transfers over a slow network (Neon) can pass Prisma's 5 s default (spec, E6).
const SEED_TRANSACTION_TIMEOUT_MS = 60_000;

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
 * Creates the demo Organization, its Rate row, its 64 Members (Ewa and Kuba with accounts,
 * #3–#64 without) and its Operator, or verifies that they are already there, then writes the
 * settled history when the register is empty, all in one transaction. Existing rows are never
 * changed: no password reset, no relinking, no role change, no new Rate or start date. Any
 * mismatch aborts everything with `SeedConflictError`, a broken history with
 * `SeedInvalidHistoryError`. A demo database seeded before D44 answers `legacy` and must be
 * recreated (operator-without-membership spec, Q4).
 */
export async function runDemoSeed(
  db: PrismaClient,
  config: SeedConfig,
  options: SeedOptions = {},
): Promise<SeedResult> {
  // Hash once, outside the transaction: hashing is deliberately slow.
  const passwordHash = await hashPassword(config.password);

  return db.$transaction(
    async (tx) => {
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

      const result: SeedResult = { created: 0, verified: 0, history: "skipped", transfers: 0 };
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
      } else {
        await verifyDemoOperator(tx, organization.id, operator);
        result.verified += 1;
      }

      const profiles = await createOrVerifyProfiles(tx, organization.id);
      result.created += profiles.created;
      result.verified += profiles.verified;

      const existingTransfers = await tx.transfer.count({
        where: { organizationId: organization.id },
      });
      if (existingTransfers > 0) {
        result.transfers = existingTransfers;
        return result;
      }
      result.transfers = await writeDemoHistory(tx, organization, options.history ?? DEMO_HISTORY);
      result.history = "created";
      return result;
    },
    { timeout: SEED_TRANSACTION_TIMEOUT_MS },
  );
}

type DemoUser = NonNullable<Awaited<ReturnType<typeof findDemoUser>>>;

/** Ola's existing account: a password sign-in, her name, and exactly the `operator` row. */
async function verifyDemoOperator(
  tx: Tx,
  organizationId: string,
  operator: DemoUser,
): Promise<void> {
  const credential = operator.accounts.find((account) => account.accountId === operator.id);
  if (
    !credential?.password ||
    operator.name !== `${DEMO_OPERATOR.firstName} ${DEMO_OPERATOR.lastName}`
  ) {
    throw new SeedConflictError("email");
  }
  const roles = await tx.organizationRole.findMany({
    where: { organizationId, userId: operator.id },
    select: { role: true },
  });
  if (roles.length !== 1 || roles[0]?.role !== "operator") throw new SeedConflictError("role");
}

/**
 * Members #3–#64: profiles with no account. One that exists must have the demo's name and
 * start date and no account, or the seed stops with `number`; the missing ones are created
 * together.
 */
async function createOrVerifyProfiles(
  tx: Tx,
  organizationId: string,
): Promise<{ created: number; verified: number }> {
  const existing = await tx.memberProfile.findMany({
    where: {
      organizationId,
      membershipNumber: { in: DEMO_PROFILES.map((profile) => profile.membershipNumber) },
    },
    select: {
      membershipNumber: true,
      firstName: true,
      lastName: true,
      duesStartDate: true,
      userId: true,
    },
  });
  const byNumber = new Map(existing.map((profile) => [profile.membershipNumber, profile]));
  const missing = DEMO_PROFILES.filter((demo) => {
    const profile = byNumber.get(demo.membershipNumber);
    if (!profile) return true;
    if (
      profile.userId !== null ||
      profile.firstName !== demo.firstName ||
      profile.lastName !== demo.lastName ||
      profile.duesStartDate.getTime() !== dbDate(demo.duesStartDate).getTime()
    ) {
      throw new SeedConflictError("number");
    }
    return false;
  });
  if (missing.length > 0) {
    await tx.memberProfile.createMany({
      data: missing.map((demo) => ({
        organizationId,
        userId: null,
        membershipNumber: demo.membershipNumber,
        firstName: demo.firstName,
        lastName: demo.lastName,
        duesStartDate: dbDate(demo.duesStartDate),
      })),
    });
  }
  return { created: missing.length, verified: existing.length };
}

/**
 * Writes the history into the empty register: each Settlement decided by the core
 * (`settleDemoHistory`), then the Transfers and their Allocations in two batches, each
 * Allocation with the Rate of its year, as the settle save writes it. Returns the count.
 */
async function writeDemoHistory(
  tx: Tx,
  organization: { id: string; currency: string },
  history: readonly DemoHistoryTransfer[],
): Promise<number> {
  const currency = currencyFromCode(organization.currency);
  if (!currency.ok) throw new SeedInvalidHistoryError(currency.error);
  const rateRows = await tx.duesRate.findMany({
    where: { organizationId: organization.id },
    select: { validFrom: true, amountMinor: true, currency: true },
  });
  const steps = rateRows.map((row) => {
    const rate = moneyFromMinorUnits(Number(row.amountMinor));
    const rateCurrency = currencyFromCode(row.currency);
    if (!rate.ok) throw new SeedInvalidHistoryError(rate.error);
    if (!rateCurrency.ok) throw new SeedInvalidHistoryError(rateCurrency.error);
    return {
      validFrom: calendarDate(row.validFrom.toISOString().slice(0, 10)),
      rate: rate.value,
      currency: rateCurrency.value,
    };
  });
  const rates = rateSchedule(steps);
  if (!rates.ok) throw new SeedInvalidHistoryError(rates.error);
  const profiles = await tx.memberProfile.findMany({
    where: {
      organizationId: organization.id,
      membershipNumber: { in: DEMO_ROSTER.map((profile) => profile.membershipNumber) },
    },
    select: { id: true, membershipNumber: true, duesStartDate: true },
  });

  const settled = settleDemoHistory({
    history,
    organizationId: organization.id,
    currency: currency.value,
    rates: rates.value,
    members: new Map(
      profiles.map((profile) => [
        profile.membershipNumber,
        {
          id: profile.id,
          duesStartDate: calendarDate(profile.duesStartDate.toISOString().slice(0, 10)),
        },
      ]),
    ),
    newId: uuidV7,
  });

  await tx.transfer.createMany({
    data: settled.transfers.map(({ id, transfer }) => ({
      id,
      organizationId: organization.id,
      transferDate: dbDate(transfer.transferDate),
      amountMinor: BigInt(transfer.amountMinor),
      currency: currency.value,
      sender: transfer.sender,
      title: transfer.title,
    })),
  });
  await tx.allocation.createMany({
    data: settled.allocations.map((allocation) => ({
      organizationId: organization.id,
      transferId: allocation.transferId,
      memberId: allocation.memberId,
      duesYear: allocation.duesYear,
      amountMinor: BigInt(allocation.amount),
      currency: allocation.currency,
      rateMinor: BigInt(allocation.rate),
    })),
  });
  return settled.transfers.length;
}

function calendarDate(iso: string): CalendarDate {
  const parsed = calendarDateFromIso(iso);
  if (!parsed.ok) throw new SeedInvalidHistoryError(parsed.error);
  return parsed.value;
}

/** The demo history's Transfers with their ids, and every Allocation the core decided. */
export interface SettledDemoHistory {
  transfers: readonly { id: string; transfer: DemoHistoryTransfer }[];
  allocations: readonly Allocation[];
}

/**
 * Replays the demo history through the core, oldest Transfer first: for each, the Members'
 * dues are built from the Allocations decided so far, and `settleTransfer` (the function the
 * settle screen's save calls) checks the proposed rows with `lastAllocatableYear` of the
 * Transfer's date. So the seed cannot write a Settlement the app would refuse. Pure: the
 * caller supplies the Members by membership number and the Transfer ids. Throws
 * `SeedInvalidHistoryError` with the first refused Transfer's first code.
 */
export function settleDemoHistory(input: {
  history: readonly DemoHistoryTransfer[];
  organizationId: string;
  currency: CurrencyCode;
  rates: RateSchedule;
  members: ReadonlyMap<number, { id: string; duesStartDate: CalendarDate }>;
  newId: () => string;
}): SettledDemoHistory {
  const organization = toOrganizationId(input.organizationId);
  const dues = new Map<MemberId, MemberDues>();
  for (const member of input.members.values()) {
    dues.set(memberId(member.id), {
      memberId: memberId(member.id),
      organizationId: organization,
      duesStartDate: member.duesStartDate,
      allocations: [],
    });
  }

  const ordered = [...input.history].sort((a, b) => a.transferDate.localeCompare(b.transferDate));
  const transfers: { id: string; transfer: DemoHistoryTransfer }[] = [];
  const allocations: Allocation[] = [];
  for (const transfer of ordered) {
    const amount = moneyFromMinorUnits(transfer.amountMinor);
    if (!amount.ok) throw new SeedInvalidHistoryError(amount.error);
    const proposed = transfer.rows.map((row): ProposedAllocation => {
      const member = input.members.get(row.membershipNumber);
      if (!member) throw new SeedInvalidHistoryError("settlement.member_not_found");
      const year = duesYearFromNumber(row.duesYear);
      if (!year.ok) throw new SeedInvalidHistoryError(year.error);
      const rowAmount = moneyFromMinorUnits(row.amountMinor);
      if (!rowAmount.ok) throw new SeedInvalidHistoryError(rowAmount.error);
      return { memberId: memberId(member.id), duesYear: year.value, amount: rowAmount.value };
    });

    const id = input.newId();
    const decided = settleTransfer({
      transfer: {
        id: transferId(id),
        organizationId: organization,
        amount: amount.value,
        currency: input.currency,
      },
      proposed,
      members: dues,
      rates: input.rates,
      lastYear: lastAllocatableYear(calendarDate(transfer.transferDate)),
    });
    if (!decided.ok) {
      throw new SeedInvalidHistoryError(decided.error[0]?.code ?? "settlement.empty");
    }

    transfers.push({ id, transfer });
    for (const allocation of decided.value.allocations) {
      allocations.push(allocation);
      const member = dues.get(allocation.memberId);
      if (member) {
        dues.set(allocation.memberId, {
          ...member,
          allocations: [...member.allocations, allocation],
        });
      }
    }
  }
  return { transfers, allocations };
}

/**
 * A UUID version 7, as the schema's `uuid(7)` default makes it: 48 bits of Unix milliseconds,
 * then random bits. The seed needs the Transfer ids before the batch insert.
 */
function uuidV7(): string {
  const bytes = randomBytes(16);
  bytes.writeUIntBE(Date.now(), 0, 6);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** The lines `npm run db:seed` prints: counts and key types only, never a name or amount. */
export function seedSummary(result: SeedResult): string[] {
  const people = `Demo seed: ${result.created} created, ${result.verified} already present`;
  if (result.history === "created") {
    return [`${people}; history created (${result.transfers} Transfers).`];
  }
  const lines = [`${people}; history skipped: the register is not empty.`];
  // Fewer Transfers than people: a demo that was played before its history existed.
  if (result.transfers < result.created + result.verified) {
    lines.push(
      "A full demo needs a recreated database: recreate it, apply the migrations and run the seed again.",
    );
  }
  return lines;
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
