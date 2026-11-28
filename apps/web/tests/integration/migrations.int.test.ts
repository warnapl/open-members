// The add_organization_membership migration (task #12): its constraints, and a rollback
// with the down SQL documented in the PR, followed by a clean re-apply. The
// add_transfers_and_currency migration (#15): its CHECK constraints and column default. The
// add_allocations_and_dues migration (#23): its CHECKs, composite keys and backfills. The
// add_organization_roles migration (#70): its keys, delete rules and Operator backfill, and
// the drop_member_profile_role migration with its rollback (D46).
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import { Client } from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { buildAllocation } from "./builders/allocations";
import { buildDuesRate } from "./builders/dues-rates";
import {
  buildMember,
  buildMemberProfile,
  buildOperator,
  buildOrganization,
  buildOrganizationRole,
} from "./builders/organizations";
import { buildTransfer } from "./builders/transfers";
import { buildUser, buildUserWithPassword } from "./builders/users";

const MIGRATION = "20261124075549_add_organization_membership";
const TRANSFERS_MIGRATION = "20261125212717_add_transfers_and_currency";
const DUES_MIGRATION = "20261126193900_add_allocations_and_dues";
const ROLES_MIGRATION = "20261128000123_add_organization_roles";
const DROP_ROLE_MIGRATION = "20261128001342_drop_member_profile_role";

// Kept in step with the rollback section of the PR that adds the roles migrations
// (operator-without-membership spec, Data Model, Rollback). Undoing the drop restores the
// column from the stored roles; undoing the table loses every Operator without a profile.
const DROP_ROLE_DOWN_SQL = `
  CREATE TYPE org_role AS ENUM ('member', 'operator');
  ALTER TABLE member_profiles ADD COLUMN role org_role NOT NULL DEFAULT 'member';
  UPDATE member_profiles p SET role = 'operator'
  FROM organization_roles r
  WHERE r.organization_id = p.organization_id AND r.user_id = p.user_id AND r.role = 'operator';
  DELETE FROM _prisma_migrations WHERE migration_name = '${DROP_ROLE_MIGRATION}';
`;
const ADD_ROLES_DOWN_SQL = `
  DROP TABLE organization_roles;
  DROP TYPE organization_role;
  DELETE FROM _prisma_migrations WHERE migration_name = '${ROLES_MIGRATION}';
`;
const ROLES_DOWN_SQL = `
  ${DROP_ROLE_DOWN_SQL}
  ${ADD_ROLES_DOWN_SQL}
`;

// Kept in step with the rollback section of the PR that adds the dues migration. It loses
// every Settlement, so it is for a database with no real data only (settle-transfer spec,
// Data Model, Rollback).
const DUES_DOWN_SQL = `
  DROP TABLE allocations;
  DROP TABLE dues_rates;
  ALTER TABLE member_profiles DROP COLUMN dues_start_date;
  DELETE FROM _prisma_migrations WHERE migration_name = '${DUES_MIGRATION}';
`;

// Kept in step with the rollback section of the PR that adds the migration. The later
// transfers migration depends on `organizations`, so it is undone first. (Its own rollback
// keeps the table: add-transfer spec, Data Model.)
const DOWN_SQL = `
  ${ROLES_DOWN_SQL}
  ${DUES_DOWN_SQL}
  DROP TABLE transfers;
  ALTER TABLE organizations DROP COLUMN currency;
  DELETE FROM _prisma_migrations WHERE migration_name = '${TRANSFERS_MIGRATION}';
  DROP TABLE member_profiles;
  DROP TABLE organizations;
  DROP TYPE org_role;
  DELETE FROM _prisma_migrations WHERE migration_name = '${MIGRATION}';
`;

const webRoot = path.resolve(import.meta.dirname, "../..");
const prismaCli = createRequire(import.meta.url).resolve("prisma/build/index.js");

afterAll(async () => {
  await db.$disconnect();
});

describe("member profile constraints", () => {
  it("accepts positive membership numbers with no upper bound", async () => {
    const org = await buildOrganization();
    for (const membershipNumber of [1, 9999, 10000]) {
      await expect(buildMemberProfile(org.id, { membershipNumber })).resolves.toMatchObject({
        membershipNumber,
      });
    }
  });

  it.each([0, -1])("rejects membership number %i", async (membershipNumber) => {
    const org = await buildOrganization();
    await expect(buildMemberProfile(org.id, { membershipNumber })).rejects.toThrow(
      /member_profiles_membership_number_check/,
    );
  });

  it.each([
    { firstName: "", lastName: "Kowalska" },
    { firstName: "   ", lastName: "Kowalska" },
    { firstName: "Ewa", lastName: "" },
    { firstName: "Ewa", lastName: " \t " },
  ])("rejects a blank name: %o", async (names) => {
    const org = await buildOrganization();
    await expect(buildMemberProfile(org.id, names)).rejects.toThrow(/member_profiles_names_check/);
  });

  it("rejects a second profile with the same membership number in one Organization", async () => {
    const org = await buildOrganization();
    await buildMemberProfile(org.id, { membershipNumber: 42 });
    await expect(buildMemberProfile(org.id, { membershipNumber: 42 })).rejects.toThrow();
  });

  it("allows the same membership number in another Organization", async () => {
    const first = await buildOrganization();
    const second = await buildOrganization();
    await buildMemberProfile(first.id, { membershipNumber: 7 });
    await expect(buildMemberProfile(second.id, { membershipNumber: 7 })).resolves.toBeDefined();
  });

  it("rejects a second profile for the same account in one Organization", async () => {
    const org = await buildOrganization();
    const user = await buildUser();
    await buildMemberProfile(org.id, { userId: user.id });
    await expect(buildMemberProfile(org.id, { userId: user.id })).rejects.toThrow();
  });

  it("accepts profiles without an account", async () => {
    const org = await buildOrganization();
    await buildMemberProfile(org.id, { userId: null });
    await expect(buildMemberProfile(org.id, { userId: null })).resolves.toMatchObject({
      userId: null,
    });
  });

  it("blocks deleting an account or Organization that a profile still links to", async () => {
    const org = await buildOrganization();
    const user = await buildUser();
    await buildMemberProfile(org.id, { userId: user.id });

    await expect(db.user.delete({ where: { id: user.id } })).rejects.toThrow();
    await expect(db.organization.delete({ where: { id: org.id } })).rejects.toThrow();
  });
});

describe("organization role constraints (operator-without-membership spec, Data Model)", () => {
  it("rejects a second row of the same role for one account in one Organization (E6)", async () => {
    const org = await buildOrganization();
    const user = await buildUser();
    await buildOrganizationRole(org.id, user.id);

    await expect(buildOrganizationRole(org.id, user.id)).rejects.toThrow();
    await expect(
      buildOrganizationRole((await buildOrganization()).id, user.id),
    ).resolves.toBeDefined();
  });

  it("removes an account's roles with the account", async () => {
    const org = await buildOrganization();
    const user = await buildUser();
    await buildOrganizationRole(org.id, user.id);

    await db.user.delete({ where: { id: user.id } });

    expect(await db.organizationRole.count({ where: { userId: user.id } })).toBe(0);
  });

  it("blocks deleting an Organization that still has roles", async () => {
    const org = await buildOrganization({ duesRate: null });
    await buildOrganizationRole(org.id, (await buildUser()).id);

    await expect(db.organization.delete({ where: { id: org.id } })).rejects.toThrow();
  });
});

describe("transfer constraints (add-transfer spec, AC2)", () => {
  it("accepts 1 and the largest safe integer of minor units", async () => {
    const org = await buildOrganization();
    for (const amountMinor of [1n, 9_007_199_254_740_991n]) {
      await expect(buildTransfer(org.id, { amountMinor })).resolves.toMatchObject({ amountMinor });
    }
  });

  it.each([0n, -1n, 9_007_199_254_740_992n])(
    "rejects amount_minor %s on transfers_amount_minor_range",
    async (amountMinor) => {
      const org = await buildOrganization();
      await expect(buildTransfer(org.id, { amountMinor })).rejects.toThrow(
        /transfers_amount_minor_range/,
      );
    },
  );

  it.each(["pln", "PL", "P1N"])(
    "rejects the currency %j on transfers_currency_format",
    async (currency) => {
      const org = await buildOrganization();
      await expect(buildTransfer(org.id, { currency })).rejects.toThrow(
        /transfers_currency_format/,
      );
    },
  );

  it("accepts a Sender and a title of 140 characters, counted in code points", async () => {
    const org = await buildOrganization();
    const emoji = "😀".repeat(140);
    await expect(buildTransfer(org.id, { sender: emoji, title: emoji })).resolves.toMatchObject({
      sender: emoji,
      title: emoji,
    });
  });

  it.each([
    ["an empty Sender", { sender: "" }, /transfers_sender_length/],
    ["a Sender of 141 characters", { sender: "a".repeat(141) }, /transfers_sender_length/],
    ["an empty title", { title: "" }, /transfers_title_length/],
    ["a title of 141 characters", { title: "a".repeat(141) }, /transfers_title_length/],
    ["version 0", { version: 0 }, /transfers_version_positive/],
  ])("rejects %s", async (_, overrides, constraint) => {
    const org = await buildOrganization();
    await expect(buildTransfer(org.id, overrides)).rejects.toThrow(constraint);
  });

  it("gives an Organization inserted without a currency PLN", async () => {
    const [row] = await db.$queryRaw<{ currency: string }[]>`
      INSERT INTO organizations (id, slug, name, updated_at)
      VALUES (gen_random_uuid(), ${`org-${Date.now()}`}, 'Klub', now())
      RETURNING currency`;

    expect(row).toEqual({ currency: "PLN" });
  });

  it("rejects an Organization currency of zł on organizations_currency_format", async () => {
    await expect(
      db.$executeRaw`
        INSERT INTO organizations (id, slug, name, currency, updated_at)
        VALUES (gen_random_uuid(), ${`org-zl-${Date.now()}`}, 'Klub', 'zł', now())`,
    ).rejects.toThrow(/organizations_currency_format/);
  });

  it("blocks deleting an Organization that a Transfer still links to", async () => {
    const org = await buildOrganization();
    await buildTransfer(org.id);

    await expect(db.organization.delete({ where: { id: org.id } })).rejects.toThrow();
  });
});

describe("dues rate constraints (settle-transfer spec, Data Model)", () => {
  it("accepts a Rate from 1 January, from 1 and up to the largest safe integer", async () => {
    const org = await buildOrganization({ duesRate: null });

    await expect(
      buildDuesRate(org.id, { validFrom: "1900-01-01", amountMinor: 1n }),
    ).resolves.toMatchObject({ amountMinor: 1n });
    await expect(
      buildDuesRate(org.id, { validFrom: "9999-01-01", amountMinor: 9_007_199_254_740_991n }),
    ).resolves.toMatchObject({ amountMinor: 9_007_199_254_740_991n });
  });

  it.each([
    ["amount 0", { amountMinor: 0n }, /dues_rates_amount_minor_range/],
    ["a negative amount", { amountMinor: -1n }, /dues_rates_amount_minor_range/],
    ["an unsafe amount", { amountMinor: 9_007_199_254_740_992n }, /dues_rates_amount_minor_range/],
    ["the currency pln", { currency: "pln" }, /dues_rates_currency_format/],
    ["a start on 1 February", { validFrom: "2026-02-01" }, /dues_rates_valid_from_first_of_year/],
    ["a start on 2 January", { validFrom: "2026-01-02" }, /dues_rates_valid_from_first_of_year/],
    ["a start in 1899", { validFrom: "1899-01-01" }, /dues_rates_valid_from_first_of_year/],
  ])("rejects %s", async (_, overrides, constraint) => {
    const org = await buildOrganization({ duesRate: null });

    await expect(buildDuesRate(org.id, overrides)).rejects.toThrow(constraint);
  });

  it("rejects two Rates of one Organization from the same date, but not of two", async () => {
    const first = await buildOrganization();
    const second = await buildOrganization();

    await expect(buildDuesRate(first.id)).rejects.toThrow();
    await expect(buildDuesRate(second.id, { validFrom: "2027-01-01" })).resolves.toBeDefined();
  });

  it("blocks deleting an Organization that a Rate still links to", async () => {
    const org = await buildOrganization();

    await expect(db.organization.delete({ where: { id: org.id } })).rejects.toThrow();
  });
});

describe("dues start date constraint", () => {
  it.each(["1900-01-01", "9999-12-31"])("accepts %s", async (duesStartDate) => {
    const org = await buildOrganization();

    await expect(buildMemberProfile(org.id, { duesStartDate })).resolves.toBeDefined();
  });

  it("rejects a start date before 1900 on member_profiles_dues_start_date_range", async () => {
    const org = await buildOrganization();

    await expect(buildMemberProfile(org.id, { duesStartDate: "1899-12-31" })).rejects.toThrow(
      /member_profiles_dues_start_date_range/,
    );
  });
});

describe("organization keys (engineering standards, Data and migrations)", () => {
  it("gives allocations and dues_rates a unique (organization_id, id)", async () => {
    const indexes = await db.$queryRaw<{ indexname: string }[]>`
      SELECT indexname FROM pg_indexes
      WHERE tablename IN ('allocations', 'dues_rates') AND indexdef LIKE 'CREATE UNIQUE INDEX%(organization_id, id)'
      ORDER BY indexname`;

    expect(indexes.map((index) => index.indexname)).toEqual([
      "allocations_organization_id_id_key",
      "dues_rates_organization_id_id_key",
    ]);
  });
});

describe("allocation constraints (settle-transfer spec, #23)", () => {
  async function scene() {
    const org = await buildOrganization();
    const member = await buildMemberProfile(org.id);
    const transfer = await buildTransfer(org.id, { amountMinor: 24_000 });
    return { org, member, transfer };
  }

  it("accepts the bounds of every range", async () => {
    const { org, member, transfer } = await scene();
    const target = { transferId: transfer.id, memberId: member.id };

    await expect(
      buildAllocation(org.id, { ...target, duesYear: 1900, amountMinor: 1n, rateMinor: 1n }),
    ).resolves.toBeDefined();
    await expect(
      buildAllocation(org.id, {
        ...target,
        duesYear: 9999,
        amountMinor: 9_007_199_254_740_991n,
        rateMinor: 9_007_199_254_740_991n,
      }),
    ).resolves.toMatchObject({
      amountMinor: 9_007_199_254_740_991n,
      rateMinor: 9_007_199_254_740_991n,
    });
  });

  it.each([
    ["amount 0", { amountMinor: 0n }, /allocations_amount_minor_range/],
    ["an unsafe amount", { amountMinor: 9_007_199_254_740_992n }, /allocations_amount_minor_range/],
    ["Rate 0", { rateMinor: 0n }, /allocations_rate_minor_range/],
    ["an unsafe Rate", { rateMinor: 9_007_199_254_740_992n }, /allocations_rate_minor_range/],
    ["the currency pln", { currency: "pln" }, /allocations_currency_format/],
    ["dues year 1899", { duesYear: 1899 }, /allocations_dues_year_range/],
    ["dues year 10000", { duesYear: 10_000 }, /allocations_dues_year_range/],
  ])("rejects %s", async (_, overrides, constraint) => {
    const { org, member, transfer } = await scene();

    await expect(
      buildAllocation(org.id, { transferId: transfer.id, memberId: member.id, ...overrides }),
    ).rejects.toThrow(constraint);
  });

  it("rejects a second Allocation of one Transfer to the same Member and year (P07)", async () => {
    const { org, member, transfer } = await scene();
    const target = { transferId: transfer.id, memberId: member.id };
    await buildAllocation(org.id, target);

    await expect(buildAllocation(org.id, target)).rejects.toThrow();
    await expect(buildAllocation(org.id, { ...target, duesYear: 2027 })).resolves.toBeDefined();
  });

  it("rejects an Allocation to another Organization's Member or Transfer (ADR-0002)", async () => {
    const { org, member, transfer } = await scene();
    const other = await scene();

    await expect(
      db.$executeRaw`
        INSERT INTO allocations (id, organization_id, transfer_id, member_id, dues_year, amount_minor, currency, rate_minor)
        VALUES (gen_random_uuid(), ${org.id}::uuid, ${transfer.id}::uuid, ${other.member.id}::uuid, 2026, 12000, 'PLN', 12000)`,
    ).rejects.toThrow(/allocations_organization_id_member_id_fkey/);
    await expect(
      db.$executeRaw`
        INSERT INTO allocations (id, organization_id, transfer_id, member_id, dues_year, amount_minor, currency, rate_minor)
        VALUES (gen_random_uuid(), ${org.id}::uuid, ${other.transfer.id}::uuid, ${member.id}::uuid, 2026, 12000, 'PLN', 12000)`,
    ).rejects.toThrow(/allocations_organization_id_transfer_id_fkey/);
    expect(await db.allocation.count({ where: { organizationId: org.id } })).toBe(0);
  });

  it("blocks deleting a Transfer or a Member that an Allocation still links to", async () => {
    const { org, member, transfer } = await scene();
    await buildAllocation(org.id, { transferId: transfer.id, memberId: member.id });

    await expect(db.transfer.delete({ where: { id: transfer.id } })).rejects.toThrow();
    await expect(db.memberProfile.delete({ where: { id: member.id } })).rejects.toThrow();
  });
});

describe("rollback", () => {
  it("backfills a Rate and dues start dates for rows created before the dues migration", async () => {
    await db.$disconnect();
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      await client.query(DUES_DOWN_SQL);
      // 23:30 UTC on New Year's Eve is already 2026 in Europe/Warsaw.
      const organization = await client.query<{ id: string }>(
        `INSERT INTO organizations (id, slug, name, currency, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, 'Klub', 'PLN', '2025-12-31T23:30:00Z', now())
         RETURNING id`,
        [`org-backfill-${Date.now()}`],
      );
      const organizationId = organization.rows[0]?.id;
      // 22:30 UTC on 30 June is 1 July in Warsaw (summer time); 21:30 UTC is still 30 June.
      await client.query(
        `INSERT INTO member_profiles
           (id, organization_id, membership_number, first_name, last_name, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, 1, 'Ewa', 'Nowak', '2025-06-30T22:30:00Z', now()),
                (gen_random_uuid(), $1, 2, 'Kuba', 'Wiśniewski', '2025-06-30T21:30:00Z', now())`,
        [organizationId],
      );

      await promisify(execFile)(process.execPath, [prismaCli, "migrate", "deploy"], {
        cwd: webRoot,
        env: { ...process.env },
      });

      const rates = await client.query(
        `SELECT to_char(valid_from, 'YYYY-MM-DD') AS valid_from, amount_minor::text, currency
         FROM dues_rates WHERE organization_id = $1`,
        [organizationId],
      );
      expect(rates.rows).toEqual([
        { valid_from: "2026-01-01", amount_minor: "12000", currency: "PLN" },
      ]);
      // UUID v7, as every id the app creates (engineering standards).
      const versions = await client.query(
        "SELECT uuid_extract_version(id) AS version FROM dues_rates WHERE organization_id = $1",
        [organizationId],
      );
      expect(versions.rows).toEqual([{ version: 7 }]);
      const starts = await client.query(
        `SELECT membership_number, to_char(dues_start_date, 'YYYY-MM-DD') AS start
         FROM member_profiles WHERE organization_id = $1 ORDER BY membership_number`,
        [organizationId],
      );
      expect(starts.rows).toEqual([
        { membership_number: 1, start: "2025-07-01" },
        { membership_number: 2, start: "2025-06-30" },
      ]);
    } finally {
      await client.end();
    }
  });

  it("copies every Operator profile with an account into organization_roles", async () => {
    const org = await buildOrganization();
    const operator = await buildUser();
    const member = await buildUser();
    await db.$disconnect();

    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      await client.query(ROLES_DOWN_SQL);
      await client.query(
        `INSERT INTO member_profiles
           (id, organization_id, user_id, role, membership_number, first_name, last_name, dues_start_date, updated_at)
         VALUES (gen_random_uuid(), $1, $2, 'operator', 901, 'Ola', 'Kowalska', '2026-01-01', now()),
                (gen_random_uuid(), $1, $3, 'member', 902, 'Ewa', 'Nowak', '2026-01-01', now()),
                (gen_random_uuid(), $1, NULL, 'operator', 903, 'Bez', 'Konta', '2026-01-01', now())`,
        [org.id, operator.id, member.id],
      );

      await promisify(execFile)(process.execPath, [prismaCli, "migrate", "deploy"], {
        cwd: webRoot,
        env: { ...process.env },
      });

      const roles = await client.query(
        `SELECT user_id, role::text, uuid_extract_version(id) AS version
         FROM organization_roles WHERE organization_id = $1`,
        [org.id],
      );
      expect(roles.rows).toEqual([{ user_id: operator.id, role: "operator", version: 7 }]);
    } finally {
      await client.end();
    }
  });

  it("restores member_profiles.role from the stored roles, then applies both migrations again", async () => {
    const org = await buildOrganization();
    const operator = await buildMember(org.id, { role: "operator", membershipNumber: 911 });
    const member = await buildMember(org.id, { membershipNumber: 912 });
    const roleOnly = await buildOperator(org.id);
    await db.$disconnect();

    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      await client.query(DROP_ROLE_DOWN_SQL);
      const restored = await client.query(
        `SELECT membership_number, role::text FROM member_profiles
         WHERE organization_id = $1 ORDER BY membership_number`,
        [org.id],
      );
      expect(restored.rows).toEqual([
        { membership_number: 911, role: "operator" },
        { membership_number: 912, role: "member" },
      ]);

      await client.query(ADD_ROLES_DOWN_SQL);
      await promisify(execFile)(process.execPath, [prismaCli, "migrate", "deploy"], {
        cwd: webRoot,
        env: { ...process.env },
      });

      // Every Operator with a profile keeps the role; the one without loses it (E10).
      const roles = await client.query(
        "SELECT user_id, role::text FROM organization_roles WHERE organization_id = $1",
        [org.id],
      );
      expect(roles.rows).toEqual([{ user_id: operator.user.id, role: "operator" }]);
      expect(roles.rows).not.toContainEqual(expect.objectContaining({ user_id: roleOnly.user.id }));
      expect(roles.rows).not.toContainEqual(expect.objectContaining({ user_id: member.user.id }));
      const column = await client.query(
        "SELECT 1 FROM information_schema.columns WHERE table_name = 'member_profiles' AND column_name = 'role'",
      );
      expect(column.rows).toEqual([]);
    } finally {
      await client.end();
    }
  });

  // Runs last: it drops and re-creates the tables under the shared Prisma client.
  it("rolls back without touching existing accounts, then applies again", async () => {
    const { user, account } = await buildUserWithPassword();
    const org = await buildOrganization();
    await buildMemberProfile(org.id, { userId: user.id });
    await db.$disconnect();

    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
      await client.query(DOWN_SQL);

      const tables = await client.query<{ name: string | null }>(
        "SELECT to_regclass('member_profiles')::text AS name UNION ALL SELECT to_regclass('organizations')::text",
      );
      expect(tables.rows.map((row) => row.name)).toEqual([null, null]);
      const accounts = await client.query<{ user_id: string; password: string }>(
        "SELECT user_id, password FROM accounts WHERE id = $1",
        [account.id],
      );
      expect(accounts.rows).toEqual([{ user_id: user.id, password: account.password }]);

      await promisify(execFile)(process.execPath, [prismaCli, "migrate", "deploy"], {
        cwd: webRoot,
        env: { ...process.env },
      });

      const reapplied = await client.query<{ profiles: string; users: string }>(
        "SELECT (SELECT count(*) FROM member_profiles) AS profiles, (SELECT count(*) FROM users WHERE id = $1) AS users",
        [user.id],
      );
      expect(reapplied.rows).toEqual([{ profiles: "0", users: "1" }]);
    } finally {
      await client.end();
    }
  });
});
