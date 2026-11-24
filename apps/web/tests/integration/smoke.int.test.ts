import { readdir } from "node:fs/promises";
import path from "node:path";
import { verifyPassword } from "better-auth/crypto";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { buildUserWithPassword } from "./builders/users";

const migrationsDir = path.resolve(import.meta.dirname, "../../prisma/migrations");

afterAll(async () => {
  await db.$disconnect();
});

describe("integration test database", () => {
  it("has every committed migration applied, starting with init_auth", async () => {
    const committed = (await readdir(migrationsDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    const applied = await db.$queryRaw<{ migration_name: string }[]>`
      SELECT migration_name FROM _prisma_migrations
      WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
      ORDER BY migration_name`;

    expect(committed[0]).toMatch(/_init_auth$/);
    expect(applied.map((row) => row.migration_name)).toEqual(committed);
  });

  it("connects app modules to this test file's own, empty database", async () => {
    const [row] = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;

    expect(row?.name).toMatch(/^open_members_test_/);
    expect(`/${row?.name}`).toBe(new URL(process.env.DATABASE_URL ?? "").pathname);
    expect(await db.user.count()).toBe(0);
  });

  it("stores and reads back a builder-made user with a credential account", async () => {
    const { user, password } = await buildUserWithPassword({ name: "Ewa Testowa" });

    const stored = await db.user.findUniqueOrThrow({
      where: { email: user.email },
      include: { accounts: true },
    });

    expect(stored.name).toBe("Ewa Testowa");
    expect(stored.accounts).toHaveLength(1);
    const [account] = stored.accounts;
    expect(account?.providerId).toBe("credential");
    expect(account?.accountId).toBe(user.id);
    expect(account?.password).not.toBe(password);
    expect(await verifyPassword({ hash: account?.password ?? "", password })).toBe(true);
  });
});
