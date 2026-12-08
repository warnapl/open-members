// The database side of `npm run setup` (club-setup first-install spec, steps 2 and 5). It acts
// before any Organization or account exists, so it has no OrgContext and no session: its
// authority is shell access plus the credentials in DATABASE_URL (engineering standards,
// bootstrap boundary). Its global "does anything exist" checks are the one exception to
// organisation scoping; nothing else may use them. The Prisma client is a parameter, like
// `runDemoSeed`, so the command and the planned first-run screen pass their own.
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import type { PrismaClient } from "../../generated/prisma/client";
import { todayInWarsaw } from "../transfers/dates";
import type { SetupInput } from "./schemas";

/** Why setup refuses the database. Names what it found, never a value. */
export type SetupDatabaseRefusal =
  | { code: "setup.not_migrated" }
  | { code: "setup.database_newer" }
  | { code: "setup.already_set_up"; found: "organization" | "account" };

export class SetupRefusedError extends Error {
  constructor(readonly refusal: SetupDatabaseRefusal) {
    super(
      refusal.code === "setup.already_set_up" ? `${refusal.code}: ${refusal.found}` : refusal.code,
    );
    this.name = "SetupRefusedError";
  }
}

/** A row of `_prisma_migrations`, as far as setup reads it. */
export interface MigrationRow {
  name: string;
  finished: boolean;
  rolledBack: boolean;
}

/**
 * Compares the committed migrations with the applied ones. A migration is applied when it
 * has a finished row that was not rolled back; a rolled-back row beside a finished one for
 * the same name still counts as applied, as Prisma treats it. An applied migration the code
 * does not know means the database is newer than the code, which wins over a missing one:
 * the fix is to update the code first.
 */
export function compareMigrations(
  committed: readonly string[],
  rows: readonly MigrationRow[],
): "ok" | "setup.not_migrated" | "setup.database_newer" {
  const applied = new Set(
    rows.filter((row) => row.finished && !row.rolledBack).map((row) => row.name),
  );
  const known = new Set(committed);
  if ([...applied].some((name) => !known.has(name))) return "setup.database_newer";
  if (committed.some((name) => !applied.has(name))) return "setup.not_migrated";
  return "ok";
}

type Db = Pick<PrismaClient, "$queryRaw" | "organization" | "user">;

/** Which of the two kinds of row exists, if any: the Q5 condition. */
async function findExisting(db: Db): Promise<"organization" | "account" | null> {
  if (await db.organization.findFirst({ select: { id: true } })) return "organization";
  if (await db.user.findFirst({ select: { id: true } })) return "account";
  return null;
}

/**
 * Checks the database before setup asks anything: every committed migration applied and no
 * unknown one, then no Organization and no account. Throws `SetupRefusedError`; a database
 * error propagates.
 */
export async function checkSetupDatabase(db: Db, migrationNames: readonly string[]): Promise<void> {
  // to_regclass is null when the table does not exist (a database never migrated).
  const [table] = await db.$queryRaw<{ name: string | null }[]>`
    SELECT to_regclass('_prisma_migrations')::text AS name`;
  if (!table?.name) throw new SetupRefusedError({ code: "setup.not_migrated" });

  const rows = await db.$queryRaw<
    { migration_name: string; finished: boolean; rolled_back: boolean }[]
  >`
    SELECT migration_name,
           finished_at IS NOT NULL AS finished,
           rolled_back_at IS NOT NULL AS rolled_back
    FROM _prisma_migrations`;
  const migrations = compareMigrations(
    migrationNames,
    rows.map((row) => ({
      name: row.migration_name,
      finished: row.finished,
      rolledBack: row.rolled_back,
    })),
  );
  if (migrations !== "ok") throw new SetupRefusedError({ code: migrations });

  const found = await findExisting(db);
  if (found) throw new SetupRefusedError({ code: "setup.already_set_up", found });
}

// The transaction-level advisory lock that serializes concurrent setup runs. Any fixed key
// works; this one is used by nothing else.
const SETUP_LOCK_KEY = 7_031_123_001n;

export interface SetupResult {
  organizationId: string;
  userId: string;
}

/**
 * Writes the Organization, its one Rate, the first Operator's account, its credential and
 * its `operator` role in one transaction, and nothing else (D37: no member profile). The Rate
 * applies from 1 January of the current year in Warsaw, and the core's earliest step covers
 * every earlier year too. A concurrent run that wrote first makes this one throw
 * `SetupRefusedError` (`already_set_up`) with nothing written.
 */
export async function runSetup(
  db: PrismaClient,
  input: SetupInput,
  now: Date = new Date(),
): Promise<SetupResult> {
  // Hash outside the transaction: hashing is deliberately slow.
  const passwordHash = await hashPassword(input.password);
  const year = todayInWarsaw(now).slice(0, 4);

  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SETUP_LOCK_KEY})`;
    const found = await findExisting(tx);
    if (found) throw new SetupRefusedError({ code: "setup.already_set_up", found });

    const organization = await tx.organization.create({
      data: { slug: input.slug, name: input.organizationName, currency: input.currency },
    });
    await tx.duesRate.create({
      data: {
        organizationId: organization.id,
        validFrom: new Date(`${year}-01-01T00:00:00.000Z`),
        amountMinor: BigInt(input.rate.yearlyMinor),
        currency: input.currency,
      },
    });
    const userId = randomUUID();
    await tx.user.create({
      data: {
        id: userId,
        name: `${input.firstName} ${input.lastName}`,
        email: input.email,
        emailVerified: false,
      },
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
    await tx.organizationRole.create({
      data: { organizationId: organization.id, userId, role: "operator" },
    });
    return { organizationId: organization.id, userId };
  });
}
