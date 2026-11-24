// The add_organization_membership migration (task #12): its constraints, and a rollback
// with the down SQL documented in the PR, followed by a clean re-apply.
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import { Client } from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { buildMemberProfile, buildOrganization } from "./builders/organizations";
import { buildUser, buildUserWithPassword } from "./builders/users";

const MIGRATION = "20261124075549_add_organization_membership";

// Kept in step with the rollback section of the PR that adds the migration.
const DOWN_SQL = `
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

describe("rollback", () => {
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
