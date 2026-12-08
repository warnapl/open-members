// `npm run setup`'s database side (club-setup first-install spec, Implementation Plan step 3):
// the checks before any question and the one-transaction write, against this file's fresh
// migrated database. The first Operator then signs in through `signInAction`, so a Better
// Auth change to the credential row fails here rather than on an install.
import path from "node:path";
import { duesYearFromNumber, type Money } from "@open-members/core";
import { Client } from "pg";
import { afterAll, beforeEach, describe, expect, inject, it } from "vitest";
import { signInAction } from "@/features/auth/actions";
import { initialSignInState } from "@/features/auth/schemas";
import { loadMemberDues } from "@/features/dues/queries";
import { listMigrationNames } from "@/features/setup/install-files";
import {
  checkSetupDatabase,
  runSetup,
  SetupRefusedError,
  type SetupDatabaseRefusal,
} from "@/features/setup/run-setup";
import type { SetupInput } from "@/features/setup/schemas";
import { db } from "@/server/db";
import { serverEnv } from "@/server/env";
import { requireOperator } from "@/server/guards";
import type { OrgContext } from "@/server/org-context";
import { openSetupDatabase } from "../../scripts/setup-database";
import { snapshotDatabase } from "./authorization/probes";
import { buildOrganization } from "./builders/organizations";
import { buildUser } from "./builders/users";
import { redirectTarget, testRequest } from "./support/next-request";

const MIGRATIONS = listMigrationNames(path.resolve(import.meta.dirname, "../../prisma/migrations"));
// A date in 2026 in Warsaw: the Rate applies from 2026-01-01.
const NOW = new Date("2026-12-08T10:00:00Z");
const PASSWORD = "Kaczka-Gumowa-2026!";

function input(): SetupInput {
  return {
    slug: serverEnv().OPEN_MEMBERS_ORG_SLUG,
    organizationName: "Klub Testowy",
    currency: "PLN" as SetupInput["currency"],
    rate: { monthlyMinor: 1_000 as Money, yearlyMinor: 12_000 as Money },
    firstName: "Ola",
    lastName: "Zając",
    email: "ola@example.org",
    password: PASSWORD,
  };
}

async function emptyDatabase(): Promise<void> {
  await db.allocation.deleteMany();
  await db.transfer.deleteMany();
  await db.session.deleteMany();
  await db.organizationRole.deleteMany();
  await db.memberProfile.deleteMany();
  await db.account.deleteMany();
  await db.user.deleteMany();
  await db.duesRate.deleteMany();
  await db.organization.deleteMany();
}

async function refusalOf(promise: Promise<unknown>): Promise<SetupDatabaseRefusal> {
  const error: unknown = await promise.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof SetupRefusedError)) throw new Error("expected a SetupRefusedError");
  return error.refusal;
}

beforeEach(async () => {
  testRequest.reset();
  await emptyDatabase();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("runSetup on a migrated, empty database", () => {
  it("passes the checks before any question", async () => {
    await expect(checkSetupDatabase(db, MIGRATIONS)).resolves.toBeUndefined();
  });

  it("creates exactly the Organization, its Rate and the first Operator", async () => {
    const result = await runSetup(db, input(), NOW);

    expect(await db.organization.findMany()).toEqual([
      expect.objectContaining({
        id: result.organizationId,
        slug: "klub-testowy",
        name: "Klub Testowy",
        currency: "PLN",
      }),
    ]);
    expect(await db.duesRate.findMany()).toEqual([
      expect.objectContaining({
        organizationId: result.organizationId,
        validFrom: new Date("2026-01-01T00:00:00Z"),
        amountMinor: 12_000n,
        currency: "PLN",
      }),
    ]);
    expect(await db.user.findMany()).toEqual([
      expect.objectContaining({
        id: result.userId,
        name: "Ola Zając",
        email: "ola@example.org",
        emailVerified: false,
      }),
    ]);
    const accounts = await db.account.findMany();
    expect(accounts).toEqual([
      expect.objectContaining({
        userId: result.userId,
        accountId: result.userId,
        providerId: "credential",
      }),
    ]);
    expect(accounts[0]?.password).not.toContain(PASSWORD);
    expect(await db.organizationRole.findMany()).toEqual([
      expect.objectContaining({
        organizationId: result.organizationId,
        userId: result.userId,
        role: "operator",
      }),
    ]);
    expect(await db.memberProfile.count()).toBe(0);
    expect(await db.transfer.count()).toBe(0);
    expect(await db.allocation.count()).toBe(0);
    expect(await db.session.count()).toBe(0);
  });

  it("gives every dues year, earlier and later, a Rate of 120 zł", async () => {
    const { organizationId, userId } = await runSetup(db, input(), NOW);
    const ctx: OrgContext = { organizationId, userId, roles: ["operator"], memberId: null };

    const { rates } = await db.$transaction((tx) => loadMemberDues(ctx, tx, []));

    for (const year of [2000, 2025, 2026, 2027, 2040]) {
      const duesYear = duesYearFromNumber(year);
      if (!duesYear.ok) throw new Error(duesYear.error);
      expect(rates.rateFor(duesYear.value)).toBe(12_000);
    }
  });

  it("lets the first Operator sign in, in any letter case, to „Zaplecze” without membership", async () => {
    await runSetup(db, input(), NOW);
    const form = new FormData();
    form.set("email", "OLA@Example.org");
    form.set("password", PASSWORD);

    await expect(redirectTarget(signInAction(initialSignInState, form))).resolves.toBe(
      "/backoffice",
    );
    await expect(requireOperator()).resolves.toMatchObject({ roles: ["operator"], memberId: null });
  });
});

describe("setup refuses a database in use", () => {
  it("refuses a second run before any question, with every table unchanged", async () => {
    await runSetup(db, input(), NOW);
    const before = await snapshotDatabase();

    await expect(refusalOf(checkSetupDatabase(db, MIGRATIONS))).resolves.toEqual({
      code: "setup.already_set_up",
      found: "organization",
    });
    await expect(
      refusalOf(runSetup(db, { ...input(), email: "inna@example.org" }, NOW)),
    ).resolves.toEqual({ code: "setup.already_set_up", found: "organization" });

    expect(await snapshotDatabase()).toEqual(before);
  });

  it("refuses an Organization under another slug, such as the demo club", async () => {
    await buildOrganization({ slug: "klub-gumowej-kaczki" });
    const before = await snapshotDatabase();

    await expect(refusalOf(checkSetupDatabase(db, MIGRATIONS))).resolves.toEqual({
      code: "setup.already_set_up",
      found: "organization",
    });
    await expect(refusalOf(runSetup(db, input(), NOW))).resolves.toMatchObject({
      found: "organization",
    });
    expect(await snapshotDatabase()).toEqual(before);
  });

  it("refuses an account alone", async () => {
    await buildUser();
    const before = await snapshotDatabase();

    await expect(refusalOf(checkSetupDatabase(db, MIGRATIONS))).resolves.toEqual({
      code: "setup.already_set_up",
      found: "account",
    });
    await expect(refusalOf(runSetup(db, input(), NOW))).resolves.toMatchObject({
      found: "account",
    });
    expect(await snapshotDatabase()).toEqual(before);
  });

  it("lets only one of two concurrent runs write", async () => {
    const results = await Promise.allSettled([
      runSetup(db, input(), NOW),
      runSetup(db, { ...input(), email: "druga@example.org" }, NOW),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const [rejected] = results.filter((result) => result.status === "rejected");
    expect(rejected?.reason).toBeInstanceOf(SetupRefusedError);
    expect((rejected?.reason as SetupRefusedError).refusal.code).toBe("setup.already_set_up");
    expect(await db.organization.count()).toBe(1);
    expect(await db.user.count()).toBe(1);
    expect(await db.account.count()).toBe(1);
    expect(await db.duesRate.count()).toBe(1);
  });
});

describe("setup refuses a database that is not migrated", () => {
  it("finds a committed migration the database lacks", async () => {
    await expect(
      refusalOf(checkSetupDatabase(db, [...MIGRATIONS, "29991231000000_future"])),
    ).resolves.toEqual({ code: "setup.not_migrated" });
  });

  it("finds an applied migration the code does not know", async () => {
    await expect(refusalOf(checkSetupDatabase(db, MIGRATIONS.slice(0, -1)))).resolves.toEqual({
      code: "setup.database_newer",
    });
  });

  it("refuses a database where the migrations never ran", async () => {
    const { adminUrl } = inject("integrationDatabase");
    const name = `open_members_unmigrated_${Date.now()}`;
    const admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    // The name is generated above, never input.
    await admin.query(`CREATE DATABASE "${name}"`);
    const url = new URL(adminUrl);
    url.pathname = `/${name}`;
    // The command's own client: the test's `db` reaches only this file's migrated database.
    const fresh = openSetupDatabase(url.toString());
    try {
      await expect(refusalOf(fresh.check(MIGRATIONS))).resolves.toEqual({
        code: "setup.not_migrated",
      });
    } finally {
      // Not dropped: DROP DATABASE forces a checkpoint that takes seconds while the other
      // files write, and the container is thrown away after the run, as every file's is.
      await fresh.close();
      await admin.end();
    }
  });
});
