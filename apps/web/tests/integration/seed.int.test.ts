// The demo seed contract (sign-in spec). This test exercises the seed itself, so it is
// the one integration test that uses the demo data instead of builders.
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { signInAction } from "@/features/auth/actions";
import { MAX_SIGN_IN_PASSWORD_LENGTH } from "@/features/auth/password-policy";
import { initialSignInState } from "@/features/auth/schemas";
import { db } from "@/server/db";
import { serverEnv } from "@/server/env";
import { findStoredRoles } from "@/server/org-context";
import {
  DEMO_DUES_RATE,
  DEMO_ORGANIZATION,
  DEMO_PEOPLE,
  DEMO_SETTLEMENT,
  readSeedConfig,
  runDemoSeed,
  SeedConflictError,
} from "../../prisma/demo-seed";
import { buildAllocation } from "./builders/allocations";
import { buildMemberProfile, buildOrganization } from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";
import { buildUser } from "./builders/users";
import { redirectTarget, testRequest } from "./support/next-request";

const config = { password: "seed-test-password" };
const [ewa, kuba, operator] = DEMO_PEOPLE;
const webRoot = path.resolve(import.meta.dirname, "../..");
const jitiCli = path.join(
  path.dirname(createRequire(import.meta.url).resolve("jiti/package.json")),
  "lib/jiti-cli.mjs",
);

async function emptyDatabase(): Promise<void> {
  await db.allocation.deleteMany();
  await db.transfer.deleteMany();
  await db.session.deleteMany();
  await db.memberProfile.deleteMany();
  await db.account.deleteMany();
  await db.user.deleteMany();
  await db.duesRate.deleteMany();
  await db.organization.deleteMany();
}

async function snapshot() {
  return {
    organizations: await db.organization.findMany({ orderBy: { slug: "asc" } }),
    users: await db.user.findMany({ orderBy: { email: "asc" } }),
    accounts: await db.account.findMany({ orderBy: { id: "asc" } }),
    profiles: await db.memberProfile.findMany({ orderBy: { membershipNumber: "asc" } }),
    roles: await db.organizationRole.findMany({ orderBy: { id: "asc" } }),
    duesRates: await db.duesRate.findMany({ orderBy: { validFrom: "asc" } }),
    transfers: await db.transfer.findMany({ orderBy: { id: "asc" } }),
    allocations: await db.allocation.findMany({ orderBy: { id: "asc" } }),
  };
}

beforeEach(async () => {
  testRequest.reset();
  await emptyDatabase();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("preconditions", () => {
  it("rejects a demo password the sign-in endpoint cannot accept", () => {
    const maxLengthPassword = "x".repeat(MAX_SIGN_IN_PASSWORD_LENGTH);
    const env = {
      OPEN_MEMBERS_ALLOW_DEMO_SEED: "1",
      OPEN_MEMBERS_DEMO_PASSWORD: maxLengthPassword,
    };
    expect(readSeedConfig(env)).toEqual({ password: maxLengthPassword });
    expect(() =>
      readSeedConfig({ ...env, OPEN_MEMBERS_DEMO_PASSWORD: maxLengthPassword + "x" }),
    ).toThrow("seed.password_too_long");
  });

  it("refuses without the opt-in or without a password", () => {
    expect(() => readSeedConfig({ OPEN_MEMBERS_DEMO_PASSWORD: "x" })).toThrow("seed.not_allowed");
    expect(() =>
      readSeedConfig({ OPEN_MEMBERS_ALLOW_DEMO_SEED: "true", OPEN_MEMBERS_DEMO_PASSWORD: "x" }),
    ).toThrow("seed.not_allowed");
    expect(() => readSeedConfig({ OPEN_MEMBERS_ALLOW_DEMO_SEED: "1" })).toThrow("seed.no_password");
    expect(() =>
      readSeedConfig({ OPEN_MEMBERS_ALLOW_DEMO_SEED: "1", OPEN_MEMBERS_DEMO_PASSWORD: "" }),
    ).toThrow("seed.no_password");
  });

  it("exits non-zero before connecting when the opt-in is missing", async () => {
    // `npm run db:seed` runs this CLI; the database URL points nowhere on purpose.
    const result: unknown = await promisify(execFile)(
      process.execPath,
      [jitiCli, "prisma/seed.ts"],
      {
        cwd: webRoot,
        env: {
          ...process.env,
          DATABASE_URL: "postgresql://nobody:nothing@127.0.0.1:1/none",
          OPEN_MEMBERS_ALLOW_DEMO_SEED: "",
          OPEN_MEMBERS_DEMO_PASSWORD: "",
        },
      },
    ).catch((error: unknown) => error);

    expect(result).toMatchObject({ code: 1 });
    expect((result as { stderr: string }).stderr.trim()).toBe(
      "seed.not_allowed: set OPEN_MEMBERS_ALLOW_DEMO_SEED=1 to seed a local demo database.",
    );
  });
});

describe("runDemoSeed", () => {
  it("creates the demo Organization, its three people and Ola's Settlement on an empty database", async () => {
    await expect(runDemoSeed(db, config)).resolves.toEqual({ created: 4, verified: 0 });

    const { organizations, users, accounts, profiles } = await snapshot();
    expect(organizations).toMatchObject([DEMO_ORGANIZATION]);
    expect(users.map((user) => [user.email, user.name])).toEqual(
      [ewa, kuba, operator]
        .map((person) => [person.email, `${person.firstName} ${person.lastName}`])
        .sort(),
    );
    expect(accounts).toHaveLength(3);
    for (const account of accounts) {
      expect(account).toMatchObject({ providerId: "credential", accountId: account.userId });
    }
    expect(profiles.map((profile) => profile.membershipNumber)).toEqual([1, 2, 3]);
    const olaUser = await db.user.findUniqueOrThrow({ where: { email: operator.email } });
    expect((await snapshot()).roles.map((row) => [row.userId, row.role])).toEqual([
      [olaUser.id, "operator"],
    ]);
    expect(profiles.every((profile) => profile.organizationId === organizations[0]?.id)).toBe(true);
  });

  it("gives the demo Organization one 120 zł Rate from 2025 and each person a dues start date", async () => {
    await runDemoSeed(db, config);

    const { organizations, profiles, duesRates } = await snapshot();
    expect(
      duesRates.map((rate) => [
        rate.organizationId,
        rate.validFrom.toISOString().slice(0, 10),
        rate.amountMinor,
        rate.currency,
      ]),
    ).toEqual([[organizations[0]?.id, "2025-01-01", DEMO_DUES_RATE.amountMinor, "PLN"]]);
    expect(
      profiles.map((profile) => [
        profile.membershipNumber,
        profile.duesStartDate.toISOString().slice(0, 10),
      ]),
    ).toEqual([
      [1, "2026-01-10"],
      [2, "2026-02-01"],
      [3, "2025-01-15"],
    ]);
  });

  it("keeps an existing demo Organization's Rate and start dates on a rerun", async () => {
    await runDemoSeed(db, config);
    // As the migration's backfill leaves an existing demo database.
    await db.duesRate.updateMany({ data: { validFrom: new Date("2024-01-01T00:00:00Z") } });
    await db.memberProfile.updateMany({
      data: { duesStartDate: new Date("2024-06-30T00:00:00Z") },
    });
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).resolves.toEqual({ created: 0, verified: 4 });
    expect(await snapshot()).toEqual(before);
  });

  it("leaves every value, link and password hash unchanged on a rerun", async () => {
    await runDemoSeed(db, config);
    const first = await snapshot();

    await expect(runDemoSeed(db, { password: "a-different-password" })).resolves.toEqual({
      created: 0,
      verified: 4,
    });

    expect(await snapshot()).toEqual(first);
  });

  it("aborts with nothing written when Ewa's email already exists unlinked", async () => {
    await buildUser({ email: ewa.email, name: `${ewa.firstName} ${ewa.lastName}` });

    const failure = await runDemoSeed(db, config).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(SeedConflictError);
    expect(failure).toMatchObject({ keyType: "email", message: "seed.conflict: email" });
    expect(String((failure as Error).message)).not.toContain(ewa.email);
    expect(await db.organization.count()).toBe(0);
    expect(await db.user.count()).toBe(1);
  });

  it("rejects a linked credential account without a password and preserves its rows", async () => {
    await runDemoSeed(db, config);
    await db.account.updateMany({
      where: { user: { email: operator.email } },
      data: { password: null },
    });
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).rejects.toMatchObject({ keyType: "email" });
    expect(await snapshot()).toEqual(before);
  });

  it("rolls everything back when the third person conflicts", async () => {
    await buildUser({ email: operator.email });

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: email");

    expect(await db.organization.count()).toBe(0);
    expect(await db.memberProfile.count()).toBe(0);
    expect(await db.user.count()).toBe(1);
  });

  it("aborts when a demo number belongs to someone else", async () => {
    const organization = await buildOrganization(DEMO_ORGANIZATION);
    await buildMemberProfile(organization.id, { membershipNumber: 2, userId: null });

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: number");
    expect(await db.user.count()).toBe(0);
  });

  it("aborts instead of changing a demo person's role", async () => {
    await runDemoSeed(db, config);
    await db.organizationRole.deleteMany();

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: number");
    expect(await db.organizationRole.count()).toBe(0);
  });

  it("aborts when the slug belongs to an Organization with another name", async () => {
    await buildOrganization({ slug: DEMO_ORGANIZATION.slug, name: "Inny Klub" });

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: slug");
    expect(await db.user.count()).toBe(0);
  });
});

describe("Ola's demo Settlement (member card spec, PR 2)", () => {
  async function demoRows() {
    const transfers = await db.transfer.findMany({
      select: {
        id: true,
        transferDate: true,
        amountMinor: true,
        currency: true,
        sender: true,
        title: true,
      },
    });
    const allocations = await db.allocation.findMany({
      orderBy: { duesYear: "asc" },
      select: {
        transferId: true,
        duesYear: true,
        amountMinor: true,
        currency: true,
        rateMinor: true,
        member: { select: { membershipNumber: true } },
      },
    });
    return { transfers, allocations };
  }

  async function removeSeededSettlement(): Promise<void> {
    await db.allocation.deleteMany();
    await db.transfer.deleteMany();
  }

  async function olaProfile() {
    return db.memberProfile.findFirstOrThrow({
      where: { membershipNumber: operator.membershipNumber },
    });
  }

  it("settles 180 zł as 120 zł for 2025 and 60 zł for 2026, for Ola only, once after two runs", async () => {
    await runDemoSeed(db, config);
    await expect(runDemoSeed(db, config)).resolves.toEqual({ created: 0, verified: 4 });

    const { transfers, allocations } = await demoRows();
    expect(transfers).toEqual([
      {
        id: expect.stringMatching(
          /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
        ),
        transferDate: new Date(`${DEMO_SETTLEMENT.transferDate}T00:00:00Z`),
        amountMinor: 18_000n,
        currency: "PLN",
        sender: "OLA ZAJĄC",
        title: "Składka 2025 i część 2026",
      },
    ]);
    expect(allocations).toEqual(
      [
        [2025, 12_000n],
        [2026, 6_000n],
      ].map(([duesYear, amountMinor]) => ({
        transferId: transfers[0]?.id,
        duesYear,
        amountMinor,
        currency: "PLN",
        rateMinor: DEMO_DUES_RATE.amountMinor,
        member: { membershipNumber: operator.membershipNumber },
      })),
    );
  });

  it("creates one demo Settlement when two reruns start together", async () => {
    await runDemoSeed(db, config);
    await removeSeededSettlement();

    const results = await Promise.all([runDemoSeed(db, config), runDemoSeed(db, config)]);

    expect(results).toContainEqual({ created: 1, verified: 3 });
    expect(results).toContainEqual({ created: 0, verified: 4 });
    const { transfers, allocations } = await demoRows();
    expect(transfers).toHaveLength(1);
    expect(allocations).toHaveLength(2);
  });

  it("checks dues after an in-flight Settlement for Ola commits", async () => {
    await runDemoSeed(db, config);
    await removeSeededSettlement();
    const ola = await olaProfile();
    const transfer = await buildTransfer(ola.organizationId, { title: "Inna składka" });
    const memberLocked = Promise.withResolvers<void>();

    const [, result] = await Promise.all([
      db.$transaction(async (tx) => {
        // Use the same member-row lock as the Operator settlement action.
        await tx.$queryRaw`SELECT id FROM member_profiles WHERE id = ${ola.id}::uuid FOR UPDATE`;
        memberLocked.resolve();
        await expect
          .poll(
            async () => {
              const [status] = await tx.$queryRaw<{ waiting: boolean }[]>`
              SELECT EXISTS (
                SELECT 1 FROM pg_locks
                WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid))
              ) AS waiting`;
              return status?.waiting;
            },
            { timeout: 3_000 },
          )
          .toBe(true);
        await tx.allocation.create({
          data: {
            organizationId: ola.organizationId,
            transferId: transfer.id,
            memberId: ola.id,
            duesYear: 2025,
            amountMinor: 12_000n,
            currency: "PLN",
            rateMinor: 12_000n,
          },
        });
      }),
      memberLocked.promise.then(() => runDemoSeed(db, config)),
    ]);

    expect(result).toEqual({
      created: 0,
      verified: 3,
      settlementSkipped: ["settlement.exceeds_due"],
    });
    expect(await db.transfer.count()).toBe(1);
    expect(await db.allocation.count()).toBe(1);
  });

  it.each([
    [
      "Ola already has 2025 Allocations",
      async () => {
        const ola = await olaProfile();
        const transfer = await buildTransfer(ola.organizationId, { title: "Inna składka" });
        await buildAllocation(ola.organizationId, {
          transferId: transfer.id,
          memberId: ola.id,
          duesYear: 2025,
        });
      },
      ["settlement.exceeds_due"],
    ],
    [
      "Ola's start date is in 2026",
      async () => {
        await db.memberProfile.update({
          where: { id: (await olaProfile()).id },
          data: { duesStartDate: new Date("2026-03-01T00:00:00Z") },
        });
      },
      ["settlement.year_before_start"],
    ],
  ])("inserts nothing and reports the codes when %s", async (_, prepare, codes) => {
    await runDemoSeed(db, config);
    await removeSeededSettlement();
    await prepare();
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).resolves.toEqual({
      created: 0,
      verified: 3,
      settlementSkipped: codes,
    });
    expect(await snapshot()).toEqual(before);
  });

  it("prints the skip with codes only and still exits 0 from the CLI (E10)", async () => {
    await runDemoSeed(db, config);
    await removeSeededSettlement();
    await db.memberProfile.update({
      where: { id: (await olaProfile()).id },
      data: { duesStartDate: new Date("2026-03-01T00:00:00Z") },
    });

    const result = await promisify(execFile)(process.execPath, [jitiCli, "prisma/seed.ts"], {
      cwd: webRoot,
      env: {
        ...process.env,
        OPEN_MEMBERS_ALLOW_DEMO_SEED: "1",
        OPEN_MEMBERS_DEMO_PASSWORD: config.password,
      },
    });

    expect(result.stderr.trim()).toBe("seed.demo_settlement_skipped: settlement.year_before_start");
    expect(result.stdout.trim()).toBe("Demo seed: 0 created, 3 already present.");
    expect(await db.transfer.count()).toBe(0);
  });
});

describe("seeded accounts", () => {
  it("let Ewa and the Operator sign in, and the Operator holds the operator role", async () => {
    await runDemoSeed(db, config);
    // A demo deployment configures the demo Organization's slug; here the configured slug is
    // the test one, so the seeded Organization takes it. Sign-in looks up the landing in the
    // configured Organization (access-landing spec, D41).
    const organization = await db.organization.update({
      where: { slug: DEMO_ORGANIZATION.slug },
      data: { slug: serverEnv().OPEN_MEMBERS_ORG_SLUG },
    });

    for (const person of [ewa, operator]) {
      testRequest.reset();
      const form = new FormData();
      form.set("email", person.email);
      form.set("password", config.password);

      // Each lands on the panel of their highest role (access-landing spec, D41).
      await expect(redirectTarget(signInAction(initialSignInState, form))).resolves.toBe(
        person.role === "operator" ? "/backoffice" : "/me",
      );

      const user = await db.user.findUniqueOrThrow({ where: { email: person.email } });
      await expect(findStoredRoles(organization.id, user.id)).resolves.toEqual(
        person.role === "operator" ? ["operator"] : [],
      );
    }
  });
});
