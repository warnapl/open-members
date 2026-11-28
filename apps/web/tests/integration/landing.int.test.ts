// `/` only redirects (access-landing spec, „The start page only redirects”, D40 and D41).
// It calls the real route handler; the fake request scope stands in for Next's.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/route";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOperator,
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
  vi.restoreAllMocks();
});

afterAll(async () => {
  await db.$disconnect();
});

async function signedInMember(role: "member" | "operator" = "member") {
  const member = await buildMember(configuredOrgId, { role });
  await signInAs(member.user.email, member.password);
  return member;
}

describe("GET / for a signed-out visitor", () => {
  it("redirects a visitor without a session to /sign-in", async () => {
    await expect(redirectTarget(GET())).resolves.toBe("/sign-in");
  });

  it("redirects an expired session to /sign-in", async () => {
    const member = await signedInMember("operator");
    await db.session.updateMany({
      where: { userId: member.user.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    await expect(redirectTarget(GET())).resolves.toBe("/sign-in");
  });

  it("redirects an ended session to /sign-in", async () => {
    const member = await signedInMember("operator");
    await db.session.deleteMany({ where: { userId: member.user.id } });

    await expect(redirectTarget(GET())).resolves.toBe("/sign-in");
  });
});

describe("GET / for a signed-in account", () => {
  it("redirects a Member who is not an Operator to /me, never to /backoffice", async () => {
    await signedInMember();

    await expect(redirectTarget(GET())).resolves.toBe("/me");
  });

  it("redirects an Operator to /backoffice", async () => {
    await signedInMember("operator");

    await expect(redirectTarget(GET())).resolves.toBe("/backoffice");
  });

  it("redirects an Operator without a profile to /backoffice (operator-without-membership spec)", async () => {
    const operator = await buildOperator(configuredOrgId);
    await signInAs(operator.user.email, operator.password);

    await expect(redirectTarget(GET())).resolves.toBe("/backoffice");
  });

  it("redirects an account whose only role is in another Organization to /no-membership (E7)", async () => {
    const outsider = await buildOperator(otherOrgId);
    await signInAs(outsider.user.email, outsider.password);

    await expect(redirectTarget(GET())).resolves.toBe("/no-membership");
  });

  it("redirects an account without a profile to /no-membership", async () => {
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(redirectTarget(GET())).resolves.toBe("/no-membership");
  });

  it("redirects an account whose only profile is in another Organization to /no-membership", async () => {
    const outsider = await buildMember(otherOrgId, { role: "operator" });
    await signInAs(outsider.user.email, outsider.password);

    await expect(redirectTarget(GET())).resolves.toBe("/no-membership");
  });

  it("redirects an Operator of another Organization who is only a Member here to /me (E4)", async () => {
    const person = await buildMember(otherOrgId, { role: "operator" });
    await buildMemberProfile(configuredOrgId, { userId: person.user.id, role: "member" });
    await signInAs(person.user.email, person.password);

    await expect(redirectTarget(GET())).resolves.toBe("/me");
  });

  it("applies a downgrade on the next request (E3)", async () => {
    const operator = await signedInMember("operator");
    await expect(redirectTarget(GET())).resolves.toBe("/backoffice");

    await db.organizationRole.deleteMany({ where: { userId: operator.user.id } });

    await expect(redirectTarget(GET())).resolves.toBe("/me");
  });
});

describe("GET / when the database is unavailable (E1)", () => {
  it("redirects to /sign-in when the session cannot be checked, logging only the error name", async () => {
    const member = await signedInMember("operator");
    vi.spyOn(auth.api, "getSession").mockRejectedValueOnce(new Error(member.user.email));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(redirectTarget(GET())).resolves.toBe("/sign-in");
    expect(log).toHaveBeenCalledExactlyOnceWith("auth.unavailable", "Error");
  });

  it("redirects to /sign-in when the profile lookup fails, logging only the error name", async () => {
    const member = await signedInMember("operator");
    vi.spyOn(db.memberProfile, "findUnique").mockRejectedValueOnce(new Error(member.user.email));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(redirectTarget(GET())).resolves.toBe("/sign-in");
    expect(log).toHaveBeenCalledExactlyOnceWith("auth.unavailable", "Error");
  });
});
