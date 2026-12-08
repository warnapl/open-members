// Named actions, the role map and the type of a checked context (named-actions spec,
// sections 1, 4 and 5).
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import type { operatorAction } from "./action-wrappers";
import type { requirePermission } from "./guards";
import type { OrgContext } from "./org-context";
import { ORG_ROLES } from "./org-context";
import { can, PERMISSIONS, permit, type Permission, type PermittedContext } from "./permissions";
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

  it("returns null for an empty list, which checks nothing, even for an Operator", () => {
    const emptyList: readonly string[] = [];

    // @ts-expect-error an empty list does not compile; this proves the run-time refusal
    expect(permit(context(["operator"]), emptyList)).toBeNull();
  });
});

// Type tests (section 5): never called, so Vitest runs nothing; `npm run typecheck` fails when
// a `@ts-expect-error` line compiles. A widened argument would type a context with more
// named actions than the run-time check proved (E10), and a misspelt one is rejected (E6).
declare const requirePermissionForTypes: typeof requirePermission;
declare const operatorActionForTypes: typeof operatorAction;

export function namedActionArgumentTypes(ctx: OrgContext, schema: z.ZodType): void {
  const oneOfTwo = "transfers.view" as "transfers.view" | "transfers.edit";
  const anyNamedAction = "transfers.view" as Permission;
  const list: Permission[] = ["transfers.view"];
  const alternatives = ["transfers.view"] as
    readonly ["transfers.view"] | readonly ["transfers.edit"];
  const longerOrShorter = ["transfers.view"] as
    readonly ["transfers.view"] | readonly ["transfers.create", "transfers.settle"];
  const withRest = ["transfers.view"] as readonly ["transfers.view", ..."transfers.edit"[]];
  const withOptional = ["transfers.view"] as readonly ["transfers.view", "transfers.edit"?];
  const handler = async () => ({ ok: true as const, data: null });

  // Accepted: literals, one named action per element, in every form.
  permit(ctx, ["transfers.view"]);
  permit(ctx, ["transfers.create", "transfers.settle"]);
  void requirePermissionForTypes("transfers.view");
  void requirePermissionForTypes("transfers.create", "transfers.settle");
  operatorActionForTypes("xAction", ["transfers.create", "transfers.settle"], schema, handler);
  operatorActionForTypes("xAction", ["transfers.edit"], schema, async (checked) => {
    const edit: PermittedContext<"transfers.edit"> = checked;
    return { ok: true, data: edit.organizationId };
  });

  // @ts-expect-error a union element could hold either named action
  permit(ctx, [oneOfTwo]);
  // @ts-expect-error `Permission` itself is a union of every named action
  permit(ctx, [anyNamedAction]);
  // @ts-expect-error a plain array is not a non-empty tuple
  permit(ctx, list);
  // @ts-expect-error an empty list checks nothing
  permit(ctx, []);
  // @ts-expect-error alternative lists of one length: the check proves one of them
  permit(ctx, alternatives);
  // @ts-expect-error alternative lists of different lengths
  permit(ctx, longerOrShorter);
  // @ts-expect-error a rest element may hold none of its named action
  permit(ctx, withRest);
  // @ts-expect-error an optional element may be missing
  permit(ctx, withOptional);
  // @ts-expect-error a misspelt named action (E6)
  permit(ctx, ["transfer.view"]);

  // @ts-expect-error a union element could hold either named action
  void requirePermissionForTypes(oneOfTwo);
  // @ts-expect-error `Permission` itself is a union of every named action
  void requirePermissionForTypes(anyNamedAction);
  // @ts-expect-error a plain array is not a non-empty tuple
  void requirePermissionForTypes(...list);
  // @ts-expect-error a page must name at least one named action
  void requirePermissionForTypes();
  // @ts-expect-error alternative lists: the check proves only one of them
  void requirePermissionForTypes(...longerOrShorter);
  // @ts-expect-error a rest element may hold none of its named action
  void requirePermissionForTypes(...withRest);

  // @ts-expect-error a union element could hold either named action
  operatorActionForTypes("xAction", [oneOfTwo], schema, handler);
  // @ts-expect-error `Permission` itself is a union of every named action
  operatorActionForTypes("xAction", [anyNamedAction], schema, handler);
  // @ts-expect-error a plain array is not a non-empty tuple
  operatorActionForTypes("xAction", list, schema, handler);
  // @ts-expect-error alternative lists: the check proves only one of them
  operatorActionForTypes("xAction", longerOrShorter, schema, handler);
  // @ts-expect-error an optional element may be missing
  operatorActionForTypes("xAction", withOptional, schema, handler);
  // @ts-expect-error an action without named actions (named-actions spec, Delta)
  operatorActionForTypes("xAction", schema, handler);

  // The context an action's handler gets holds only the action's named actions.
  operatorActionForTypes("xAction", ["transfers.view"], schema, async (checked) => {
    // @ts-expect-error checked for transfers.view, not transfers.edit
    const edit: PermittedContext<"transfers.edit"> = checked;
    return { ok: true, data: edit.organizationId };
  });
  // @ts-expect-error a plain OrgContext is not a checked one
  const unchecked: PermittedContext<"transfers.view"> = ctx;
  void unchecked;
}
