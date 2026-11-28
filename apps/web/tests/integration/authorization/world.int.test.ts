// Smoke test of the authorization matrix's two-Organization world.
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { B_MARKER, buildWorld } from "./world";

afterAll(async () => {
  await db.$disconnect();
});

function rolesOf(userId: string) {
  return db.organizationRole.findMany({
    where: { userId },
    select: { organizationId: true, role: true },
  });
}

describe("buildWorld", () => {
  it("builds A as the configured Organization and B with marked names", async () => {
    const world = await buildWorld();

    const profiles = await db.memberProfile.findMany({ orderBy: { id: "asc" } });
    const inA = profiles.filter((profile) => profile.organizationId === world.a.id);
    const inB = profiles.filter((profile) => profile.organizationId === world.b.id);

    expect(await db.organization.findUniqueOrThrow({ where: { id: world.a.id } })).toMatchObject({
      slug: process.env.OPEN_MEMBERS_ORG_SLUG,
    });
    expect(inA).toEqual(world.a.profiles);
    expect(inB).toEqual(world.b.profiles);
    expect(inA.length + inB.length).toBe(profiles.length);
    expect(inA.every((profile) => !profile.firstName.startsWith(B_MARKER))).toBe(true);
    expect(inB.every((profile) => profile.firstName.startsWith(B_MARKER))).toBe(true);
  });

  it("gives each Organization one Operator, one Member and rows without an account", async () => {
    const world = await buildWorld();

    for (const side of [world.a, world.b]) {
      expect(side.operator.profile).toMatchObject({ organizationId: side.id });
      expect(side.member.profile).toMatchObject({ organizationId: side.id });
      expect(await rolesOf(side.operator.user.id)).toEqual([
        { organizationId: side.id, role: "operator" },
      ]);
      expect(await rolesOf(side.member.user.id)).toEqual([]);
      expect(side.rows.length).toBeGreaterThan(0);
      expect(side.rows.every((row) => row.organizationId === side.id && !row.userId)).toBe(true);
    }
  });

  it("builds the cross-Organization accounts", async () => {
    const world = await buildWorld();
    const profilesOf = (userId: string) =>
      db.memberProfile.findMany({ where: { userId }, select: { organizationId: true } });

    expect(await profilesOf(world.operatorOfBMemberOfA.user.id)).toEqual(
      expect.arrayContaining([{ organizationId: world.a.id }, { organizationId: world.b.id }]),
    );
    expect(await profilesOf(world.operatorOfBMemberOfA.user.id)).toHaveLength(2);
    expect(await rolesOf(world.operatorOfBMemberOfA.user.id)).toEqual([
      { organizationId: world.b.id, role: "operator" },
    ]);
    expect(await profilesOf(world.operatorOfBWithoutA.user.id)).toEqual([
      { organizationId: world.b.id },
    ]);
    expect(await rolesOf(world.operatorOfBWithoutA.user.id)).toEqual([
      { organizationId: world.b.id, role: "operator" },
    ]);
    expect(await profilesOf(world.accountWithoutProfile.user.id)).toEqual([]);
    expect(await rolesOf(world.accountWithoutProfile.user.id)).toEqual([]);
  });

  it("builds the Operators without a profile (operator-without-membership spec)", async () => {
    const world = await buildWorld();
    const profilesOf = (userId: string) => db.memberProfile.count({ where: { userId } });

    expect(await profilesOf(world.a.operatorWithoutProfile.user.id)).toBe(0);
    expect(await rolesOf(world.a.operatorWithoutProfile.user.id)).toEqual([
      { organizationId: world.a.id, role: "operator" },
    ]);
    expect(await profilesOf(world.operatorOfBRoleOnly.user.id)).toBe(0);
    expect(await rolesOf(world.operatorOfBRoleOnly.user.id)).toEqual([
      { organizationId: world.b.id, role: "operator" },
    ]);
  });

  it("leaves nothing of the previous world behind", async () => {
    const first = await buildWorld();
    const second = await buildWorld();

    expect(await db.organization.count()).toBe(2);
    expect(await db.organization.findUnique({ where: { id: first.a.id } })).toBeNull();
    // Two people per Organization, the two cross-Organization accounts, one without a profile,
    // and the two Operators without a profile.
    expect(await db.user.count()).toBe(9);
    expect(second.a.id).not.toBe(first.a.id);
  });
});
