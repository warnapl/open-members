import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import {
  findMemberProfile,
  findStoredRoles,
  getConfiguredOrganization,
} from "@/server/org-context";
import {
  buildConfiguredOrganization,
  buildMemberProfile,
  buildOrganization,
  buildOrganizationRole,
} from "./builders/organizations";
import { buildUser } from "./builders/users";

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("getConfiguredOrganization", () => {
  // Runs first: this file's database starts with no Organization.
  it("fails without falling back when the configured Organization does not exist (E6)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await buildOrganization({ slug: "inny-klub" });

    await expect(getConfiguredOrganization()).rejects.toThrow("org.not_configured");
    expect(log).toHaveBeenCalledExactlyOnceWith("org.not_configured");
  });

  it("returns the Organization named by OPEN_MEMBERS_ORG_SLUG", async () => {
    const configured = await buildConfiguredOrganization();

    await expect(getConfiguredOrganization()).resolves.toEqual({ id: configured.id });
  });
});

describe("findMemberProfile", () => {
  it("finds the account's profile in the given Organization only", async () => {
    const here = await buildOrganization();
    const elsewhere = await buildOrganization();
    const user = await buildUser();
    const profile = await buildMemberProfile(here.id, { userId: user.id });
    await buildMemberProfile(elsewhere.id, { userId: user.id });

    await expect(findMemberProfile(here.id, user.id)).resolves.toEqual({ id: profile.id });
  });

  it("returns null for an account whose only profile is in another Organization", async () => {
    const here = await buildOrganization();
    const elsewhere = await buildOrganization();
    const user = await buildUser();
    await buildMemberProfile(elsewhere.id, { userId: user.id });

    await expect(findMemberProfile(here.id, user.id)).resolves.toBeNull();
  });
});

describe("findStoredRoles (operator-without-membership spec)", () => {
  it("returns the account's stored roles in the given Organization only", async () => {
    const here = await buildOrganization();
    const elsewhere = await buildOrganization();
    const user = await buildUser();
    const other = await buildUser();
    await buildOrganizationRole(here.id, user.id);
    await buildOrganizationRole(elsewhere.id, other.id);

    await expect(findStoredRoles(here.id, user.id)).resolves.toEqual(["operator"]);
    await expect(findStoredRoles(elsewhere.id, user.id)).resolves.toEqual([]);
  });

  it("returns no roles for a Member: membership is never stored as a role", async () => {
    const here = await buildOrganization();
    const user = await buildUser();
    await buildMemberProfile(here.id, { userId: user.id });

    await expect(findStoredRoles(here.id, user.id)).resolves.toEqual([]);
  });
});
