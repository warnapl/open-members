// Named actions and the role map (named-actions spec, sections 1 and 4).
import { describe, expect, it } from "vitest";
import type { OrgContext } from "./org-context";
import { ORG_ROLES } from "./org-context";
import { can, PERMISSIONS, permit } from "./permissions";
import { rolePermissions } from "./role-permissions";

function context(roles: OrgContext["roles"]): OrgContext {
  return { organizationId: "org", userId: "user", roles, memberId: null };
}

describe("PERMISSIONS", () => {
  it("is the nine named actions of the catalogue, each once", () => {
    expect(PERMISSIONS).toEqual([
      "members.view",
      "transfers.view",
      "transfers.create",
      "transfers.edit",
      "transfers.delete",
      "transfers.import",
      "transfers.settle",
      "organization.edit",
      "rates.edit",
    ]);
  });
});

describe("rolePermissions", () => {
  it("gives the Operator every named action and the Member none (D56)", () => {
    expect([...rolePermissions.operator].sort()).toEqual([...PERMISSIONS].sort());
    expect(rolePermissions.member).toEqual([]);
  });

  // S6 replaces this test when it adds a role that holds some named actions, and revisits
  // the `/me` redirect of requirePermission then (E4).
  it("gives every role either every named action or none", () => {
    for (const role of ORG_ROLES) {
      const held = new Set(rolePermissions[role]);
      expect([0, PERMISSIONS.length], role).toContain(held.size);
      expect(rolePermissions[role], role).toHaveLength(held.size);
    }
  });
});

describe("can", () => {
  it.each(PERMISSIONS)("answers %s for each kind of context", (permission) => {
    expect(can(context(["member"]), permission)).toBe(false);
    expect(can(context(["operator"]), permission)).toBe(true);
    expect(can(context(["member", "operator"]), permission)).toBe(true);
    expect(can(context([]), permission)).toBe(false);
  });
});

describe("permit", () => {
  it("returns the same context when every listed named action is held", () => {
    const operator = context(["member", "operator"]);

    expect(permit(operator, ["transfers.create", "transfers.settle"])).toBe(operator);
    expect(permit(operator, ["rates.edit"])).toBe(operator);
  });

  it("returns null when any listed named action is missing", () => {
    expect(permit(context(["member"]), ["members.view"])).toBeNull();
    expect(permit(context([]), ["transfers.view", "transfers.settle"])).toBeNull();
  });
});
