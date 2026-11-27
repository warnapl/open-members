// Guard rows of the sign-in spec's role and ownership matrix, plus E5a, E5b and E10.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import {
  landingPath,
  redirectIfSignedIn,
  requireMember,
  requireOperator,
  requireSession,
} from "@/server/guards";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOrganization,
} from "./builders/organizations";
import { buildUserWithPassword } from "./builders/users";
import { redirectTarget, testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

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

async function currentSessionIds(userId: string): Promise<string[]> {
  const sessions = await db.session.findMany({ where: { userId }, select: { id: true } });
  return sessions.map((session) => session.id);
}

describe("without a valid session", () => {
  const guards = { requireSession, requireMember, requireOperator };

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

describe("requireMember", () => {
  it("returns the Member's OrgContext in the configured Organization (AC1)", async () => {
    const member = await signedInMember();

    await expect(requireMember()).resolves.toEqual({
      organizationId: configuredOrgId,
      userId: member.user.id,
      memberId: member.profile.id,
      role: "member",
    });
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

describe("requireOperator", () => {
  it("returns the Operator's OrgContext (AC2)", async () => {
    const operator = await signedInMember("operator");

    await expect(requireOperator()).resolves.toMatchObject({
      organizationId: configuredOrgId,
      memberId: operator.profile.id,
      role: "operator",
    });
  });

  it("sends a Member to /me", async () => {
    await signedInMember();

    await expect(redirectTarget(requireOperator())).resolves.toBe("/me");
  });

  it("sends an Operator of another Organization who is only a Member here to /me", async () => {
    const person = await buildMember(otherOrgId, { role: "operator" });
    await buildMemberProfile(configuredOrgId, { userId: person.user.id, role: "member" });
    await signInAs(person.user.email, person.password);

    await expect(redirectTarget(requireOperator())).resolves.toBe("/me");
    await expect(requireMember()).resolves.toMatchObject({ role: "member" });
  });

  it("sends an account without a profile to /no-membership", async () => {
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(redirectTarget(requireOperator())).resolves.toBe("/no-membership");
  });

  it("applies a downgrade on the next request and keeps the session (E5a)", async () => {
    const operator = await signedInMember("operator");
    await expect(requireOperator()).resolves.toMatchObject({ role: "operator" });

    await db.memberProfile.update({ where: { id: operator.profile.id }, data: { role: "member" } });

    await expect(redirectTarget(requireOperator())).resolves.toBe("/me");
    await expect(requireMember()).resolves.toMatchObject({ role: "member" });
    expect(await currentSessionIds(operator.user.id)).toHaveLength(1);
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
    await buildMemberProfile(configuredOrgId, { userId: person.user.id, role: "member" });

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
