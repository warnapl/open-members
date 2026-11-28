// The demo seed contract (sign-in spec; operator-without-membership spec, D44 and Q4; demo
// self-host spec: the 64 Members and the history). This test exercises the seed itself, so it
// is the one integration test that uses the demo data instead of builders.
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { signInAction } from "@/features/auth/actions";
import { MAX_SIGN_IN_PASSWORD_LENGTH } from "@/features/auth/password-policy";
import { initialSignInState } from "@/features/auth/schemas";
import { getOwnCard } from "@/features/member-card/queries";
import { formatPaidYears, formatPartialYears } from "@/features/members/format";
import { listMembers } from "@/features/members/queries";
import { db } from "@/server/db";
import { serverEnv } from "@/server/env";
import { findMemberProfile, findStoredRoles, type OrgContext } from "@/server/org-context";
import {
  DEMO_DUES_RATE,
  DEMO_HISTORY,
  DEMO_MEMBERS,
  DEMO_OPERATOR,
  DEMO_ORGANIZATION,
  DEMO_ROSTER,
  readSeedConfig,
  runDemoSeed,
  SeedConflictError,
  SeedInvalidHistoryError,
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
const HISTORY = DEMO_HISTORY.length;
/** A fresh demo: Ewa, Kuba, Ola and Members #3–#64 created, and the history written. */
const FRESH = { created: 65, verified: 0, history: "created", transfers: HISTORY } as const;
/** A rerun on a fresh demo: everyone verified, the history skipped. */
const RERUN = { created: 0, verified: 65, history: "skipped", transfers: HISTORY } as const;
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
  it("creates the demo Organization, 64 Members of whom only Ewa and Kuba have accounts, and Ola as an Operator only (D44)", async () => {
    await expect(runDemoSeed(db, config)).resolves.toEqual(FRESH);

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
    expect(profiles.map((profile) => [profile.membershipNumber, profile.userId])).toEqual(
      DEMO_ROSTER.map(({ membershipNumber }) => [
        membershipNumber,
        [null, idOf(ewa.email), idOf(kuba.email)][membershipNumber] ?? null,
      ]),
    );
    expect(
      profiles.map((profile) => [profile.membershipNumber, profile.firstName, profile.lastName]),
    ).toEqual(DEMO_ROSTER.map((demo) => [demo.membershipNumber, demo.firstName, demo.lastName]));
    expect(profiles.every((profile) => profile.organizationId === organizations[0]?.id)).toBe(true);
    // Ola: the operator row and nothing else; no profile, number, card or Allocation.
    expect(roles.map((row) => [row.organizationId, row.userId, row.role])).toEqual([
      [organizations[0]?.id, idOf(ola.email), "operator"],
    ]);
    expect(transfers).toHaveLength(HISTORY);
    expect(allocations.length).toBeGreaterThan(HISTORY);
    // Nothing for Ewa or Kuba: the scene's 240 zł Transfer is theirs.
    const ewaAndKuba = profiles.filter((profile) => profile.membershipNumber <= 2);
    expect(
      allocations.filter((row) => ewaAndKuba.some((profile) => profile.id === row.memberId)),
    ).toEqual([]);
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
    ).toEqual(DEMO_ROSTER.map((demo) => [demo.membershipNumber, demo.duesStartDate]));
  });

  it("keeps an existing demo Organization's Rate and start dates on a rerun", async () => {
    await runDemoSeed(db, config);
    // As the migration's backfill leaves an existing demo database (Ewa and Kuba predate it).
    await db.duesRate.updateMany({ data: { validFrom: new Date("2024-01-01T00:00:00Z") } });
    await db.memberProfile.updateMany({
      where: { membershipNumber: { in: [1, 2] } },
      data: { duesStartDate: new Date("2024-06-30T00:00:00Z") },
    });
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).resolves.toEqual(RERUN);
    expect(await snapshot()).toEqual(before);
  });

  it("verifies everyone on a second run, skips the history and leaves every row unchanged", async () => {
    await runDemoSeed(db, config);
    const first = await snapshot();

    await expect(runDemoSeed(db, { password: "a-different-password" })).resolves.toEqual(RERUN);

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

describe("the demo club (demo self-host spec)", () => {
  /** The demo Organization as an Operator reads it; listMembers reads only the Organization. */
  async function operatorContext(): Promise<OrgContext> {
    const organization = await db.organization.findUniqueOrThrow({
      where: { slug: DEMO_ORGANIZATION.slug },
    });
    return {
      organizationId: organization.id,
      userId: "test-operator",
      memberId: null,
      roles: ["operator"],
    };
  }

  it("creates #3–#64 next to the earlier seed's Ewa, Kuba and Ola, and writes the history", async () => {
    // A demo from before this story: today's three and an empty register.
    await runDemoSeed(db, config);
    await db.allocation.deleteMany();
    await db.transfer.deleteMany();
    await db.memberProfile.deleteMany({ where: { membershipNumber: { gte: 3 } } });

    await expect(runDemoSeed(db, config)).resolves.toEqual({
      created: 62,
      verified: 3,
      history: "created",
      transfers: HISTORY,
    });
    expect(await db.memberProfile.count()).toBe(64);
    expect(await db.user.count()).toBe(3);
  });

  it.each([
    ["another name", { firstName: "Inna", lastName: "Osoba", duesStartDate: "2024-01-02" }],
    [
      "another start date",
      { firstName: "Joanna", lastName: "Pawłowska", duesStartDate: "2024-05-01" },
    ],
  ])("answers number, writing nothing, when #17 holds a profile with %s", async (_, profile) => {
    const organization = await buildOrganization(DEMO_ORGANIZATION);
    await buildMemberProfile(organization.id, { membershipNumber: 17, userId: null, ...profile });
    const before = await snapshot();

    const failure = await runDemoSeed(db, config).catch((error: unknown) => error);

    expect(failure).toMatchObject({ keyType: "number", message: "seed.conflict: number" });
    expect(await snapshot()).toEqual(before);
  });

  it("answers number when the demo's #17 is linked to an account", async () => {
    const organization = await buildOrganization(DEMO_ORGANIZATION);
    const account = await buildUser({ email: "joanna@example.test" });
    await buildMemberProfile(organization.id, {
      membershipNumber: 17,
      userId: account.id,
      firstName: "Joanna",
      lastName: "Pawłowska",
      duesStartDate: "2024-01-02",
    });
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).rejects.toThrow("seed.conflict: number");
    expect(await snapshot()).toEqual(before);
  });

  it("reads on the members list as the guide says, on two pages", async () => {
    await runDemoSeed(db, config);
    const ctx = await operatorContext();

    const first = await listMembers(ctx, { page: 1 });
    const second = await listMembers(ctx, { page: 2 });

    expect(first).toMatchObject({ total: 64, pageCount: 2 });
    expect(first.rows).toHaveLength(50);
    expect(second.rows).toHaveLength(14);
    const read = (membershipNumber: number) => {
      const row = [...first.rows, ...second.rows].find(
        (entry) => entry.membershipNumber === membershipNumber,
      );
      if (!row) throw new Error(`#${membershipNumber} is not listed`);
      return [
        `${row.lastName} ${row.firstName}`,
        formatPaidYears(row.paidYears),
        // formatMoney keeps the amount and „zł” together with a no-break space.
        formatPartialYears(row.partialYears, first.currency).replaceAll(" ", " "),
      ];
    };
    expect(read(3)).toEqual(["Lewandowski Marek", "2021–2025", ""]);
    expect(read(4)).toEqual(["Kamińska Zofia", "2023–2025", "2026 (brakuje 60,00 zł)"]);
    expect(read(5)).toEqual(["Zieliński Piotr", "2022–2023, 2025", ""]);
    expect(read(8)).toEqual(["Wiśniewski Tomasz", "2021–2026", ""]);
    expect(read(1)).toEqual(["Nowak Ewa", "brak", ""]);
    expect(read(2)).toEqual(["Wiśniewski Kuba", "brak", ""]);
  });

  it("leaves Ewa's card with no paid-through date", async () => {
    await runDemoSeed(db, config);
    const { organizationId } = await operatorContext();
    const ewaUser = await db.user.findUniqueOrThrow({ where: { email: ewa.email } });
    const ewaProfile = await db.memberProfile.findFirstOrThrow({
      where: { organizationId, userId: ewaUser.id },
    });

    const card = await getOwnCard({
      organizationId,
      userId: ewaUser.id,
      memberId: ewaProfile.id,
      roles: ["member"],
    });

    expect(card).toMatchObject({ membershipNumber: 1, paidThrough: null });
  });

  it("writes no history into a register that holds a Transfer, but still creates the Members", async () => {
    const organization = await buildOrganization(DEMO_ORGANIZATION);
    await buildTransfer(organization.id);

    await expect(runDemoSeed(db, config)).resolves.toEqual({
      created: 65,
      verified: 0,
      history: "skipped",
      transfers: 1,
    });
    expect(await db.transfer.count()).toBe(1);
    expect(await db.allocation.count()).toBe(0);
    expect(await db.memberProfile.count()).toBe(64);
  });

  it("answers invalid_history and writes nothing when the history breaks a rule", async () => {
    const [first] = DEMO_HISTORY;
    if (!first) throw new Error("The demo history is empty.");
    // The same year paid twice: the core refuses the second Settlement (R09).
    const broken = [first, { ...first, transferDate: "2026-12-01" }];

    const failure = await runDemoSeed(db, config, { history: broken }).catch(
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(SeedInvalidHistoryError);
    expect(failure).toMatchObject({ message: "seed.invalid_history: settlement.exceeds_due" });
    expect(await db.organization.count()).toBe(0);
    expect(await db.user.count()).toBe(0);
    expect(await db.transfer.count()).toBe(0);
  });

  it("prints the counts from the CLI, then the skipped history on a rerun", async () => {
    const seed = () =>
      promisify(execFile)(process.execPath, [jitiCli, "prisma/seed.ts"], {
        cwd: webRoot,
        env: {
          ...process.env,
          OPEN_MEMBERS_ALLOW_DEMO_SEED: "1",
          OPEN_MEMBERS_DEMO_PASSWORD: config.password,
        },
      });

    await expect(seed()).resolves.toMatchObject({
      stdout: `Demo seed: 65 created, 0 already present; history created (${HISTORY} Transfers).\n`,
    });
    await expect(seed()).resolves.toMatchObject({
      stdout:
        "Demo seed: 0 created, 65 already present; history skipped: the register is not empty.\n",
    });
  });
});

describe("a demo database seeded before D44 (operator-without-membership spec, Q4, E11)", () => {
  it("answers legacy and writes nothing when Ola's account has a profile", async () => {
    await runDemoSeed(db, config);
    const organization = await db.organization.findUniqueOrThrow({
      where: { slug: DEMO_ORGANIZATION.slug },
    });
    const olaUser = await db.user.findUniqueOrThrow({ where: { email: ola.email } });
    await buildMemberProfile(organization.id, { userId: olaUser.id, membershipNumber: 99 });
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

    await expect(runDemoSeed(db, config)).resolves.toEqual(FRESH);
    const demo = await db.organization.findUniqueOrThrow({
      where: { slug: DEMO_ORGANIZATION.slug },
    });
    const unrelated = await buildUser({ email: "other@klub-gumowej-kaczki.example" });
    await buildMemberProfile(demo.id, { userId: unrelated.id, membershipNumber: 99 });
    const before = await snapshot();

    await expect(runDemoSeed(db, config)).resolves.toEqual(RERUN);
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
