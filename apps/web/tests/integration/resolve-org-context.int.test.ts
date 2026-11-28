// resolveOrgContext(): the non-redirecting context lookup behind the action wrappers
// (operator-only spec, section 1, and E7).
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { resolveOrgContext } from "@/server/guards";
import {
  buildConfiguredOrganization,
  buildMember,
  buildMemberProfile,
  buildOperator,
  buildOrganization,
} from "./builders/organizations";
import { buildUserWithPassword } from "./builders/users";
import { testRequest } from "./support/next-request";
import { signInAs } from "./support/sessions";

beforeEach(() => {
  testRequest.reset();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("resolveOrgContext", () => {
  // Runs first: this file's database starts without the configured Organization.
  it("throws for a signed-in account when the configured Organization is missing (E7)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { user, password } = await buildUserWithPassword();
    await signInAs(user.email, password);

    await expect(resolveOrgContext()).rejects.toThrow("org.not_configured");
    expect(log).toHaveBeenCalledExactlyOnceWith("org.not_configured");
  });

  it("returns no_session without a session cookie", async () => {
    await buildConfiguredOrganization();

    await expect(resolveOrgContext()).resolves.toEqual({ ok: false, reason: "no_session" });
  });

  it("returns no_session for an expired session", async () => {
    const orgId = (await db.organization.findFirstOrThrow({ where: { slug: "klub-testowy" } })).id;
    const member = await buildMember(orgId);
    await signInAs(member.user.email, member.password);
    await db.session.updateMany({
      where: { userId: member.user.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    await expect(resolveOrgContext()).resolves.toEqual({ ok: false, reason: "no_session" });
  });

  it("returns no_role with the account id when the account has no role here", async () => {
    const outsider = await buildMember((await buildOrganization()).id, { role: "operator" });
    await signInAs(outsider.user.email, outsider.password);

    await expect(resolveOrgContext()).resolves.toEqual({
      ok: false,
      reason: "no_role",
      userId: outsider.user.id,
    });
  });

  it("returns no_role for an account whose only role is in another Organization (E7)", async () => {
    const outsider = await buildOperator((await buildOrganization()).id);
    await signInAs(outsider.user.email, outsider.password);

    await expect(resolveOrgContext()).resolves.toEqual({
      ok: false,
      reason: "no_role",
      userId: outsider.user.id,
    });
  });

  it("returns an Operator without a profile with roles operator and no memberId (D37)", async () => {
    const orgId = (await db.organization.findFirstOrThrow({ where: { slug: "klub-testowy" } })).id;
    const operator = await buildOperator(orgId);
    await signInAs(operator.user.email, operator.password);

    await expect(resolveOrgContext()).resolves.toEqual({
      ok: true,
      ctx: { organizationId: orgId, userId: operator.user.id, roles: ["operator"], memberId: null },
    });
  });

  it("returns the OrgContext of the configured Organization only (E6)", async () => {
    const orgId = (await db.organization.findFirstOrThrow({ where: { slug: "klub-testowy" } })).id;
    const person = await buildMember((await buildOrganization()).id, { role: "operator" });
    const profile = await buildMemberProfile(orgId, { userId: person.user.id, role: "member" });
    await signInAs(person.user.email, person.password);

    await expect(resolveOrgContext()).resolves.toEqual({
      ok: true,
      ctx: {
        organizationId: orgId,
        userId: person.user.id,
        roles: ["member"],
        memberId: profile.id,
      },
    });
  });
});
