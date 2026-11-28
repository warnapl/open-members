import { describe, expect, it } from "vitest";
import { OrganizationRoleName } from "@/generated/prisma/enums";
import { hasRole, ORG_ROLES, orgRoles, type OrgContext } from "./org-context";

function context(roles: OrgContext["roles"]): OrgContext {
  return { organizationId: "org", userId: "user", roles, memberId: null };
}

describe("ORG_ROLES", () => {
  it("names every role stored in organization_roles, and member, which is never stored", () => {
    for (const stored of Object.values(OrganizationRoleName)) {
      expect(ORG_ROLES).toContain(stored);
    }
    expect(Object.values(OrganizationRoleName)).not.toContain("member");
  });
});

describe("orgRoles (operator-without-membership spec, Proposed Solution 3)", () => {
  it.each([
    ["a Member", true, [], ["member"]],
    ["an Operator who is also a Member", true, ["operator"], ["member", "operator"]],
    ["an Operator who is not a Member", false, ["operator"], ["operator"]],
    ["an account with neither", false, [], []],
  ] as const)("derives the roles of %s in the fixed order", (_, hasProfile, stored, expected) => {
    expect(orgRoles(hasProfile, stored)).toEqual(expected);
  });

  it("lists a role once even when it arrives twice", () => {
    expect(orgRoles(false, ["operator", "operator"])).toEqual(["operator"]);
  });
});

describe("hasRole", () => {
  it("answers from the context's roles only", () => {
    expect(hasRole(context(["operator"]), "operator")).toBe(true);
    expect(hasRole(context(["operator"]), "member")).toBe(false);
    expect(hasRole(context(["member"]), "operator")).toBe(false);
  });
});
