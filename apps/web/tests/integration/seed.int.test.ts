// The demo seed contract (sign-in spec; operator-without-membership spec, D44 and Q4). This
// test exercises the seed itself, so it is the one integration test that uses the demo data
// instead of builders.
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
import { findMemberProfile, findStoredRoles } from "@/server/org-context";
import {
  DEMO_DUES_RATE,
  DEMO_MEMBERS,
  DEMO_OPERATOR,
  DEMO_ORGANIZATION,
  readSeedConfig,
  runDemoSeed,
  SeedConflictError,
} from "../../prisma/demo-seed";
import {
  buildMemberProfile,
  buildOrganization,
  buildOrganizationRole,
} from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";
import { buildUser } from "./builders/users";
import { redirectTarget, testRequest } from "./support/next-request";

const config = { password: "seed-test-password" };
const [ewa, kuba] = DEMO_MEMBERS;
const ola = DEMO_OPERATOR;
const webRoot = path.resolve(import.meta.dirname, "../..");
const jitiCli = path.join(
  path.dirname(createRequire(import.meta.url).resolve("jiti/package.json")),
  "lib/jiti-cli.mjs",
);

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
  it("creates the demo Organization, Ewa and Kuba as Members and Ola as an Operator only (D44)", async () => {
    await expect(runDemoSeed(db, config)).resolves.toEqual({ created: 3, verified: 0 });

    const { organizations, users, accounts, profiles, roles, transfers, allocations } =
      await snapshot();
    expect(organizations).toMatchObject([DEMO_ORGANIZATION]);
    expect(users.map((user) => [user.email, user.name])).toEqual(
      [ewa, kuba, ola].map((person) => [person.email, `${person.firstName} ${person.lastName}`]),
    );
    expect(accounts).toHaveLength(3);
    for (const account of accounts) {
      expect(account).toMatchObject({ providerId: "credential", accountId: account.userId });
    }
    const idOf = (email: string) => users.find((user) => user.email === email)?.id;
    expect(profiles.map((profile) => [profile.membershipNumber, profile.userId])).toEqual([
      [1, idOf(ewa.email)],
      [2, idOf(kuba.email)],
    ]);
    expect(profiles.every((profile) => profile.organizationId === organizations[0]?.id)).toBe(true);
    // Ola: the operator row and nothing else; no profile, number, card or demo Transfer.
    expect(roles.map((row) => [row.organizationId, row.userId, row.role])).toEqual([
      [organizations[0]?.id, idOf(ola.email), "operator"],
    ]);
    expect(transfers).toEqual([]);
    expect(allocations).toEqual([]);
  });

  it("gives the demo Organization one 120 zł Rate from 2025 and each Member a dues start date", async () => {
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

    await expect(runDemoSeed(db, config)).resolves.toEqual({ created: 0, verified: 3 });
    expect(await snapshot()).toEqual(before);
  });

  it("verifies all three on a second run and leaves every value, link and hash unchanged", async () => {
    await runDemoSeed(db, config);
    const first = await snapshot();

    await expect(runDemoSeed(db, { password: "a-different-password" })).resolves.toEqual({
      created: 0,
      verified: 3,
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

  it("rejects Ola's credential account without a password and preserves its rows", async () => {
    await runDemoSeed(db, config);
    await db.account.updateMany({
      where: { user: { email: ola.email } },
      data: { password: null },
    });
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).rejects.toMatchObject({ keyType: "email" });
    expect(await snapshot()).toEqual(before);
  });

  it("rolls everything back when Ola's email belongs to another account", async () => {
    await buildUser({ email: ola.email });

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: email");

    expect(await db.organization.count()).toBe(0);
    expect(await db.memberProfile.count()).toBe(0);
    expect(await db.organizationRole.count()).toBe(0);
    expect(await db.user.count()).toBe(1);
  });

  it("aborts when a demo number belongs to someone else", async () => {
    const organization = await buildOrganization(DEMO_ORGANIZATION);
    await buildMemberProfile(organization.id, { membershipNumber: 2, userId: null });

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: number");
    expect(await db.user.count()).toBe(0);
  });

  it("answers role, writing nothing, when Ola's account exists without the operator row", async () => {
    await runDemoSeed(db, config);
    await db.organizationRole.deleteMany();
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: role");
    expect(await snapshot()).toEqual(before);
  });

  it("answers role instead of changing a demo Member who holds a stored role", async () => {
    await runDemoSeed(db, config);
    const organization = await db.organization.findUniqueOrThrow({
      where: { slug: DEMO_ORGANIZATION.slug },
    });
    const ewaUser = await db.user.findUniqueOrThrow({ where: { email: ewa.email } });
    await buildOrganizationRole(organization.id, ewaUser.id);
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: role");
    expect(await snapshot()).toEqual(before);
  });

  it("aborts when the slug belongs to an Organization with another name", async () => {
    await buildOrganization({ slug: DEMO_ORGANIZATION.slug, name: "Inny Klub" });

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: slug");
    expect(await db.user.count()).toBe(0);
  });
});

describe("a demo database seeded before D44 (operator-without-membership spec, Q4, E11)", () => {
  it("answers legacy and writes nothing when Ola's account has a profile", async () => {
    await runDemoSeed(db, config);
    const organization = await db.organization.findUniqueOrThrow({
      where: { slug: DEMO_ORGANIZATION.slug },
    });
    const olaUser = await db.user.findUniqueOrThrow({ where: { email: ola.email } });
    await buildMemberProfile(organization.id, { userId: olaUser.id, membershipNumber: 3 });
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).rejects.toMatchObject({ keyType: "legacy" });
    expect(await snapshot()).toEqual(before);
  });

  it("answers legacy and writes nothing when a demo account uses the old domain", async () => {
    const organization = await buildOrganization(DEMO_ORGANIZATION);
    const old = await buildUser({ email: "ewa@klub-gumowej-kaczki.example", name: "Ewa Nowak" });
    await buildMemberProfile(organization.id, { userId: old.id, membershipNumber: 1 });
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).rejects.toMatchObject({ keyType: "legacy" });
    expect(await snapshot()).toEqual(before);
  });

  it("answers legacy when the old demo Operator still has a role without a profile", async () => {
    const organization = await buildOrganization(DEMO_ORGANIZATION);
    const old = await buildUser({ email: "skarbnik@klub-gumowej-kaczki.example" });
    await buildOrganizationRole(organization.id, old.id);
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).rejects.toMatchObject({ keyType: "legacy" });
    expect(await snapshot()).toEqual(before);
  });

  it("can seed twice when unrelated accounts use the old domain", async () => {
    const other = await buildOrganization();
    const old = await buildUser({ email: "ewa@klub-gumowej-kaczki.example" });
    await buildMemberProfile(other.id, { userId: old.id, membershipNumber: 1 });

    await expect(runDemoSeed(db, config)).resolves.toEqual({ created: 3, verified: 0 });
    const demo = await db.organization.findUniqueOrThrow({
      where: { slug: DEMO_ORGANIZATION.slug },
    });
    const unrelated = await buildUser({ email: "other@klub-gumowej-kaczki.example" });
    await buildMemberProfile(demo.id, { userId: unrelated.id, membershipNumber: 99 });
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).resolves.toEqual({ created: 0, verified: 3 });
    expect(await snapshot()).toEqual(before);
  });

  it("answers legacy and writes nothing when Ola's old demo Transfer exists", async () => {
    const organization = await buildOrganization(DEMO_ORGANIZATION);
    await buildTransfer(organization.id, {
      sender: "OLA ZAJĄC",
      title: "Składka 2025 i część 2026",
    });
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: legacy");
    expect(await snapshot()).toEqual(before);
  });

  it("prints the conflict and the recreate message from the CLI and exits 1", async () => {
    const organization = await buildOrganization(DEMO_ORGANIZATION);
    await buildTransfer(organization.id, {
      sender: "OLA ZAJĄC",
      title: "Składka 2025 i część 2026",
    });

    const result: unknown = await promisify(execFile)(
      process.execPath,
      [jitiCli, "prisma/seed.ts"],
      {
        cwd: webRoot,
        env: {
          ...process.env,
          OPEN_MEMBERS_ALLOW_DEMO_SEED: "1",
          OPEN_MEMBERS_DEMO_PASSWORD: config.password,
        },
      },
    ).catch((error: unknown) => error);

    expect(result).toMatchObject({ code: 1 });
    const stderr = (result as { stderr: string }).stderr.trim().split(/\r?\n/);
    expect(stderr[0]).toBe("seed.conflict: legacy");
    expect(stderr[1]).toMatch(/seeded before D44.*Recreate the local demo database/);
    expect(await db.user.count()).toBe(0);
  });
});

describe("seeded accounts", () => {
  it("let Ewa and Ola sign in, each to the panel of their highest role (D41, D44)", async () => {
    await runDemoSeed(db, config);
    // A demo deployment configures the demo Organization's slug; here the configured slug is
    // the test one, so the seeded Organization takes it. Sign-in looks up the landing in the
    // configured Organization (access-landing spec, D41).
    const organization = await db.organization.update({
      where: { slug: DEMO_ORGANIZATION.slug },
      data: { slug: serverEnv().OPEN_MEMBERS_ORG_SLUG },
    });

    for (const [person, landing, roles, hasProfile] of [
      [ewa, "/me", [], true],
      [ola, "/backoffice", ["operator"], false],
    ] as const) {
      testRequest.reset();
      const form = new FormData();
      form.set("email", person.email);
      form.set("password", config.password);

      await expect(redirectTarget(signInAction(initialSignInState, form))).resolves.toBe(landing);

      const user = await db.user.findUniqueOrThrow({ where: { email: person.email } });
      await expect(findStoredRoles(organization.id, user.id)).resolves.toEqual(roles);
      expect(await findMemberProfile(organization.id, user.id)).toEqual(
        hasProfile ? expect.objectContaining({ id: expect.any(String) }) : null,
      );
    }
  });
});
