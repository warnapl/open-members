// Guard rows of the sign-in spec's role and ownership matrix, plus E5a, E5b and E10, the
// five kinds of account of the operator-without-membership spec (Implementation Plan step 3),
// and requirePermission with a replaced role map (named-actions spec, section 5).
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import type * as RolePermissionsModule from "@/server/role-permissions";
import {
  landingPath,
  redirectIfSignedIn,
  requireMember,
  requirePermission,
  requireOrgContext,
  requireSession,
} from "@/server/guards";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOperator,
  buildOrganization,
} from "./builders/organizations";
import { buildUserWithPassword } from "./builders/users";
import { redirectTarget, testRequest } from "./support/next-request";
import { operatorHoldsAllExcept, restoreRoleMap } from "./support/role-map";
import { signInAs } from "./support/sessions";

vi.mock("@/server/role-permissions", async (importOriginal) => ({
  rolePermissions: {
    ...(await importOriginal<typeof RolePermissionsModule>()).rolePermissions,
  },
}));

let configuredOrgId: string;
let otherOrgId: string;

beforeAll(async () => {
  configuredOrgId = (await buildConfiguredOrganization()).id;
  otherOrgId = (await buildOrganization()).id;
});

beforeEach(() => {
  testRequest.reset();
});

afterAll(async () => {
  await db.$disconnect();
});

async function signedInMember(role: "member" | "operator" = "member") {
  const member = await buildMember(configuredOrgId, { role });
  await signInAs(member.user.email, member.password);
  return member;
}

/** An Operator who is not a Member (D37): the `operator` row here, no profile. */
async function signedInOperatorWithoutProfile() {
  const operator = await buildOperator(configuredOrgId);
  await signInAs(operator.user.email, operator.password);
  return operator;
}

/** An account whose only role is the `operator` row of another Organization (E7). */
async function signedInOperatorOfOtherOrganizationOnly() {
  const outsider = await buildOperator(otherOrgId);
  await signInAs(outsider.user.email, outsider.password);
  return outsider;
}

async function currentSessionIds(userId: string): Promise<string[]> {
  const sessions = await db.session.findMany({ where: { userId }, select: { id: true } });
  return sessions.map((session) => session.id);
}

describe("without a valid session", () => {
  const guards = {
    requireSession,
    requireOrgContext,
    requireMember,
    requirePermission: () => requirePermission("transfers.view"),
  };

  it.each(Object.entries(guards))("%s sends an anonymous visitor to /sign-in", async (_, guard) => {
    await expect(redirectTarget(guard())).resolves.toBe("/sign-in");
  });

  it.each(Object.entries(guards))("%s sends an expired session to /sign-in", async (_, guard) => {
    const member = await signedInMember("operator");
    await db.session.updateMany({
      where: { userId: member.user.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    await expect(redirectTarget(guard())).resolves.toBe("/sign-in");
  });

  it.each(Object.entries(guards))("%s sends an ended session to /sign-in", async (_, guard) => {
    const member = await signedInMember("operator");
    await db.session.deleteMany({ where: { userId: member.user.id } });

    await expect(redirectTarget(guard())).resolves.toBe("/sign-in");
  });

  it("ignores a forged session cookie", async () => {
    testRequest.setCookieHeader("better-auth.session_token=forged.value");

    await expect(redirectTarget(requireSession())).resolves.toBe("/sign-in");
  });
});

describe("requireSession", () => {
  it("returns the signed-in account, with or without a member profile", async () => {
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(requireSession()).resolves.toEqual({ userId: user.id });
  });
});

describe("requireOrgContext (operator-without-membership spec, five kinds of account)", () => {
  it("returns a Member's roles: member only", async () => {
    const member = await signedInMember();

    await expect(requireOrgContext()).resolves.toEqual({
      organizationId: configuredOrgId,
      userId: member.user.id,
      roles: ["member"],
      memberId: member.profile.id,
    });
  });

  it("returns an Operator with a profile as member and operator, in that order", async () => {
    const operator = await signedInMember("operator");

    await expect(requireOrgContext()).resolves.toEqual({
      organizationId: configuredOrgId,
      userId: operator.user.id,
      roles: ["member", "operator"],
      memberId: operator.profile.id,
    });
  });

  it("returns an Operator without a profile as operator only, with no memberId (D37)", async () => {
    const operator = await signedInOperatorWithoutProfile();

    await expect(requireOrgContext()).resolves.toEqual({
      organizationId: configuredOrgId,
      userId: operator.user.id,
      roles: ["operator"],
      memberId: null,
    });
  });

  it("sends an account with neither a profile nor a role to /no-membership", async () => {
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(redirectTarget(requireOrgContext())).resolves.toBe("/no-membership");
  });

  it("sends an account whose only role is in another Organization to /no-membership (E7)", async () => {
    await signedInOperatorOfOtherOrganizationOnly();

    await expect(redirectTarget(requireOrgContext())).resolves.toBe("/no-membership");
  });

  it("sends an Operator whose role row was deleted to /no-membership and keeps the session (E3)", async () => {
    const operator = await signedInOperatorWithoutProfile();
    await db.organizationRole.delete({ where: { id: operator.role.id } });

    await expect(redirectTarget(requireOrgContext())).resolves.toBe("/no-membership");
    expect(await currentSessionIds(operator.user.id)).toHaveLength(1);
  });
});

describe("requireMember", () => {
  it("returns the Member's OrgContext in the configured Organization (AC1)", async () => {
    const member = await signedInMember();

    await expect(requireMember()).resolves.toEqual({
      organizationId: configuredOrgId,
      userId: member.user.id,
      roles: ["member"],
      memberId: member.profile.id,
    });
  });

  it("returns an Operator who is also a Member their own MemberContext", async () => {
    const operator = await signedInMember("operator");

    await expect(requireMember()).resolves.toMatchObject({
      memberId: operator.profile.id,
      roles: ["member", "operator"],
    });
  });

  it("sends an Operator without a profile to /backoffice (D41, E1)", async () => {
    await signedInOperatorWithoutProfile();

    await expect(redirectTarget(requireMember())).resolves.toBe("/backoffice");
  });

  it("sends an account whose only role is in another Organization to /no-membership (E7)", async () => {
    await signedInOperatorOfOtherOrganizationOnly();

    await expect(redirectTarget(requireMember())).resolves.toBe("/no-membership");
  });

  it("sends an account without a profile to /no-membership (Q4)", async () => {
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(redirectTarget(requireMember())).resolves.toBe("/no-membership");
  });

  it("sends an account whose only profile is in another Organization to /no-membership (E7)", async () => {
    const outsider = await buildMember(otherOrgId, { role: "operator" });
    await signInAs(outsider.user.email, outsider.password);

    await expect(redirectTarget(requireMember())).resolves.toBe("/no-membership");
  });

  it("sends an account whose profile was unlinked to /no-membership and keeps its session (E5b)", async () => {
    const member = await signedInMember();
    await db.memberProfile.update({ where: { id: member.profile.id }, data: { userId: null } });

    await expect(redirectTarget(requireMember())).resolves.toBe("/no-membership");
    expect(await currentSessionIds(member.user.id)).toHaveLength(1);
  });

  it("never picks up an unlinked profile for any session", async () => {
    await buildMemberProfile(configuredOrgId, { userId: null });
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(redirectTarget(requireMember())).resolves.toBe("/no-membership");
  });
});

describe("requirePermission (named-actions spec, section 2)", () => {
  it("returns the Operator's context (AC2)", async () => {
    const operator = await signedInMember("operator");

    await expect(requirePermission("transfers.view")).resolves.toMatchObject({
      organizationId: configuredOrgId,
      memberId: operator.profile.id,
      roles: ["member", "operator"],
    });
  });

  it("accepts an Operator without a profile (D37)", async () => {
    const operator = await signedInOperatorWithoutProfile();

    await expect(requirePermission("members.view")).resolves.toEqual({
      organizationId: configuredOrgId,
      userId: operator.user.id,
      roles: ["operator"],
      memberId: null,
    });
  });

  it("sends an account whose only role is in another Organization to /no-membership (E7)", async () => {
    await signedInOperatorOfOtherOrganizationOnly();

    await expect(redirectTarget(requirePermission("transfers.view"))).resolves.toBe(
      "/no-membership",
    );
  });

  it("sends a Member to /me", async () => {
    await signedInMember();

    await expect(redirectTarget(requirePermission("transfers.view"))).resolves.toBe("/me");
  });

  it("sends an Operator of another Organization who is only a Member here to /me", async () => {
    const person = await buildMember(otherOrgId, { role: "operator" });
    await buildMemberProfile(configuredOrgId, { userId: person.user.id });
    await signInAs(person.user.email, person.password);

    await expect(redirectTarget(requirePermission("transfers.view"))).resolves.toBe("/me");
    await expect(requireMember()).resolves.toMatchObject({ roles: ["member"] });
  });

  it("sends an account without a profile to /no-membership", async () => {
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(redirectTarget(requirePermission("transfers.view"))).resolves.toBe(
      "/no-membership",
    );
  });

  it("applies a downgrade on the next request and keeps the session (E5a)", async () => {
    const operator = await signedInMember("operator");
    await expect(requirePermission("transfers.view")).resolves.toMatchObject({
      roles: ["member", "operator"],
    });

    await db.organizationRole.deleteMany({ where: { userId: operator.user.id } });

    await expect(redirectTarget(requirePermission("transfers.view"))).resolves.toBe("/me");
    await expect(requireMember()).resolves.toMatchObject({ roles: ["member"] });
    expect(await currentSessionIds(operator.user.id)).toHaveLength(1);
  });

  describe("with the role map replaced", () => {
    afterEach(() => {
      restoreRoleMap();
    });

    // Each row calls the guard with its own literals: a table of alternative lists would not
    // compile, because the context's type would claim every named action of every row.
    it.each([
      ["the only listed named action", "transfers.view", () => requirePermission("transfers.view")],
      [
        "one of two listed named actions",
        "transfers.settle",
        () => requirePermission("transfers.create", "transfers.settle"),
      ],
    ] as const)("sends an Operator whose role lacks %s to /me", async (_, missing, guard) => {
      await signedInMember("operator");
      operatorHoldsAllExcept(missing);

      await expect(redirectTarget(guard())).resolves.toBe("/me");
    });

    it("sends an Operator without a profile whose role lacks the named action to /me", async () => {
      await signedInOperatorWithoutProfile();
      operatorHoldsAllExcept("transfers.view");

      await expect(redirectTarget(requirePermission("transfers.view"))).resolves.toBe("/me");
    });

    it("returns the context when the role holds every listed named action", async () => {
      const operator = await signedInMember("operator");
      operatorHoldsAllExcept("members.view", "rates.edit");

      await expect(
        requirePermission("transfers.create", "transfers.settle"),
      ).resolves.toMatchObject({ memberId: operator.profile.id, roles: ["member", "operator"] });
    });
  });
});

describe("landingPath (access-landing spec, D41)", () => {
  it("lands a Member who is not an Operator on /me", async () => {
    const member = await buildMember(configuredOrgId);

    await expect(landingPath(member.user.id)).resolves.toBe("/me");
  });

  it("lands an Operator on /backoffice", async () => {
    const operator = await buildMember(configuredOrgId, { role: "operator" });

    await expect(landingPath(operator.user.id)).resolves.toBe("/backoffice");
  });

  it("lands an Operator without a profile on /backoffice (D37, D41)", async () => {
    const operator = await buildOperator(configuredOrgId);

    await expect(landingPath(operator.user.id)).resolves.toBe("/backoffice");
  });

  it("lands an account whose only role is in another Organization on /no-membership (E7)", async () => {
    const outsider = await buildOperator(otherOrgId);

    await expect(landingPath(outsider.user.id)).resolves.toBe("/no-membership");
  });

  it("lands an account without a profile on /no-membership", async () => {
    const { user } = await buildUserWithPassword();

    await expect(landingPath(user.id)).resolves.toBe("/no-membership");
  });

  it("lands an account whose only profile is in another Organization on /no-membership", async () => {
    const outsider = await buildMember(otherOrgId, { role: "operator" });

    await expect(landingPath(outsider.user.id)).resolves.toBe("/no-membership");
  });

  it("lands an Operator of another Organization who is only a Member here on /me (E4)", async () => {
    const person = await buildMember(otherOrgId, { role: "operator" });
    await buildMemberProfile(configuredOrgId, { userId: person.user.id });

    await expect(landingPath(person.user.id)).resolves.toBe("/me");
  });
});

describe("redirectIfSignedIn", () => {
  it("lets a visitor without a session see the sign-in page", async () => {
    await expect(redirectIfSignedIn()).resolves.toBeUndefined();
  });

  it("sends a Member's session to /me (E10; access-landing spec, D41)", async () => {
    await signedInMember();

    await expect(redirectTarget(redirectIfSignedIn())).resolves.toBe("/me");
  });

  it("sends an Operator's session to /backoffice (E10; access-landing spec, D41)", async () => {
    await signedInMember("operator");

    await expect(redirectTarget(redirectIfSignedIn())).resolves.toBe("/backoffice");
  });

  it("sends the session of an Operator without a profile to /backoffice", async () => {
    await signedInOperatorWithoutProfile();

    await expect(redirectTarget(redirectIfSignedIn())).resolves.toBe("/backoffice");
  });

  it("sends the session of an account without a profile to /no-membership", async () => {
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(redirectTarget(redirectIfSignedIn())).resolves.toBe("/no-membership");
  });

  it("shows the form when the profile lookup fails, logging only the error name (access-landing spec, E2b)", async () => {
    await signedInMember("operator");
    const failure = vi
      .spyOn(db.memberProfile, "findUnique")
      .mockRejectedValueOnce(new Error("down"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(redirectIfSignedIn()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledExactlyOnceWith("auth.unavailable", "Error");
    failure.mockRestore();
    log.mockRestore();
  });

  it("shows the form when the session cannot be checked, logging only the error name", async () => {
    await signedInMember();
    const failure = vi.spyOn(auth.api, "getSession").mockRejectedValueOnce(new Error("down"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(redirectIfSignedIn()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledExactlyOnceWith("auth.unavailable", "Error");
    failure.mockRestore();
    log.mockRestore();
  });
});
