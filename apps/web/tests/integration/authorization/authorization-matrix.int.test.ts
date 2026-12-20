// The authorization matrix (operator-only spec, section 4, and the role and ownership
// matrix): every registry entry for every caller, scoped reads and writes for the Operator
// of A, and registry completeness against the static scan of `src/features`. Each action
// entry's named actions match its source, and the Operator of A is refused an action when
// their role lacks any one of them (named-actions spec, section 5; D56's denied path).
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import {
  findUnguardedExports,
  findUnregisteredOperatorActions,
  operatorActionPermissionsIn,
  readSourceTree,
} from "@/server/enforcement";
import { requirePermission } from "@/server/guards";
import { PERMISSIONS } from "@/server/permissions";
import type * as RolePermissionsModule from "@/server/role-permissions";
import { redirectTarget, testRequest } from "../support/next-request";
import { operatorHoldsAllExcept, restoreRoleMap } from "../support/role-map";
import { signInAs } from "../support/sessions";
import { fixtureMemberEchoAction } from "./fixtures";
import {
  operatorOperations,
  type ActionOperation,
  type OperatorOperation,
} from "./operator-registry";
import {
  encode,
  expectRefused,
  expectScopedRead,
  expectScopedWrite,
  type Encoding,
} from "./probes";
import { buildWorld, type World } from "./world";

vi.mock("@/server/role-permissions", async (importOriginal) => ({
  rolePermissions: {
    ...(await importOriginal<typeof RolePermissionsModule>()).rolePermissions,
  },
}));

const appRoot = path.resolve(import.meta.dirname, "../../..");

interface Caller {
  name: string;
  signIn(world: World): Promise<void>;
  /** The `operatorAction` refusal, or null when the caller may run Operator actions. */
  operatorActionRefusal: "auth.unauthenticated" | "auth.forbidden" | null;
  /** Where an `(operator)` page sends the caller, or null when it renders. */
  operatorPageRedirect: "/sign-in" | "/no-membership" | "/me" | null;
  /** The caller's member id in A, which a `memberAction` sees, or null when it refuses. */
  memberIdInA(world: World): string | null;
  /** The `memberAction` refusal when `memberIdInA` is null; `auth.unauthenticated` if unset. */
  memberActionRefusal?: "auth.forbidden";
}

const signIn = (account: { user: { email: string }; password: string }) =>
  signInAs(account.user.email, account.password);

const callers: Caller[] = [
  {
    name: "an anonymous visitor",
    signIn: async () => {},
    operatorActionRefusal: "auth.unauthenticated",
    operatorPageRedirect: "/sign-in",
    memberIdInA: () => null,
  },
  {
    name: "the Operator of A with an expired session",
    async signIn(world) {
      await signIn(world.a.operator);
      await db.session.updateMany({
        where: { userId: world.a.operator.user.id },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });
    },
    operatorActionRefusal: "auth.unauthenticated",
    operatorPageRedirect: "/sign-in",
    memberIdInA: () => null,
  },
  {
    name: "the Operator of A with an ended session",
    async signIn(world) {
      await signIn(world.a.operator);
      await db.session.deleteMany({ where: { userId: world.a.operator.user.id } });
    },
    operatorActionRefusal: "auth.unauthenticated",
    operatorPageRedirect: "/sign-in",
    memberIdInA: () => null,
  },
  {
    name: "an account without a profile",
    signIn: (world) => signIn(world.accountWithoutProfile),
    operatorActionRefusal: "auth.unauthenticated",
    operatorPageRedirect: "/no-membership",
    memberIdInA: () => null,
  },
  {
    name: "an Operator of B without a profile in A",
    signIn: (world) => signIn(world.operatorOfBWithoutA),
    operatorActionRefusal: "auth.unauthenticated",
    operatorPageRedirect: "/no-membership",
    memberIdInA: () => null,
  },
  {
    name: "an Operator of B by role only, with nothing in A (E7)",
    signIn: (world) => signIn(world.operatorOfBRoleOnly),
    operatorActionRefusal: "auth.unauthenticated",
    operatorPageRedirect: "/no-membership",
    memberIdInA: () => null,
  },
  {
    name: "a Member of A",
    signIn: (world) => signIn(world.a.member),
    operatorActionRefusal: "auth.forbidden",
    operatorPageRedirect: "/me",
    memberIdInA: (world) => world.a.member.profile.id,
  },
  {
    name: "an Operator of B who is a Member of A",
    signIn: (world) => signIn(world.operatorOfBMemberOfA),
    operatorActionRefusal: "auth.forbidden",
    operatorPageRedirect: "/me",
    memberIdInA: (world) => world.operatorOfBMemberOfA.profileInA.id,
  },
  {
    name: "the Operator of A",
    signIn: (world) => signIn(world.a.operator),
    operatorActionRefusal: null,
    operatorPageRedirect: null,
    memberIdInA: (world) => world.a.operator.profile.id,
  },
  {
    name: "the Operator of A without a profile (D37)",
    signIn: (world) => signIn(world.a.operatorWithoutProfile),
    operatorActionRefusal: null,
    operatorPageRedirect: null,
    memberIdInA: () => null,
    memberActionRefusal: "auth.forbidden",
  },
];
/** Both Operators of A: with a member profile, and without one (D37). */
const operatorsOfA = [
  ["the Operator of A", (world: World) => world.a.operator],
  ["the Operator of A without a profile", (world: World) => world.a.operatorWithoutProfile],
] as const;
const refusedCallers = callers.filter((caller) => caller.operatorActionRefusal !== null);

let world: World;

beforeEach(async () => {
  testRequest.reset();
  vi.restoreAllMocks();
  restoreRoleMap();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  world = await buildWorld();
});

afterAll(async () => {
  await db.$disconnect();
});

function encodings(operation: ActionOperation): Encoding[] {
  return operation.formData ? ["object", "FormData"] : ["object"];
}

/** Every input shape a refused caller tries: valid, with `organizationId`, a B target. */
function refusedCallerInputs(operation: ActionOperation) {
  return encodings(operation).flatMap((encoding) => {
    const valid = operation.validInput(world);
    const inputs = [valid, { ...valid, organizationId: world.b.id }];
    if (operation.crossOrgTargetInput) inputs.push(operation.crossOrgTargetInput(world));
    return inputs.map((input) => encode(input, encoding));
  });
}

describe.each(operatorOperations.map((operation) => [operation.key, operation] as const))(
  "%s",
  (_, operation: OperatorOperation) => {
    it.each(refusedCallers)("refuses $name and changes nothing", async (caller) => {
      await caller.signIn(world);

      if (operation.kind === "action") {
        for (const input of refusedCallerInputs(operation)) {
          await expectRefused(() => operation.action(input), {
            ok: false,
            error: caller.operatorActionRefusal,
          });
        }
      } else {
        // A query is reachable only through an `(operator)` page, whose guard redirects. Until
        // queries name their own (Phase 2), the guard asks for every named action.
        await expectRefused(
          () => redirectTarget(requirePermission(...PERMISSIONS)),
          caller.operatorPageRedirect,
        );
      }
    });

    if (operation.kind === "query") {
      it.each(operatorsOfA)("returns exactly A's rows to %s", async (_, operator) => {
        await signIn(operator(world));

        await expectScopedRead(operation, world, await requirePermission(...PERMISSIONS));
      });
      return;
    }

    describe.each(
      operatorsOfA.flatMap(([name, operator]) =>
        encodings(operation).map((encoding) => [name, encoding, operator] as const),
      ),
    )("%s, input as %s", (_, encoding, operator) => {
      it("applies valid A input and leaves B unchanged", async () => {
        await signIn(operator(world));
        await expectScopedWrite(operation, world, "valid A input", encoding);
      });

      it("ignores an organizationId of B", async () => {
        await signIn(operator(world));
        await expectScopedWrite(operation, world, "organizationId of B", encoding);
      });

      it.runIf(operation.crossOrgTargetInput)(
        "answers a target in B as a missing one and writes nothing",
        async () => {
          await signIn(operator(world));
          await expectScopedWrite(operation, world, "target in B", encoding);
        },
      );
    });
  },
);

/** Each action entry with each of its named actions. */
const actionPermissionPairs = operatorOperations.flatMap((operation) =>
  operation.kind === "action"
    ? operation.permissions.map((permission) => [operation.key, permission, operation] as const)
    : [],
);

describe("the Operator of A whose role lacks one of the action's named actions (E3)", () => {
  it.each(actionPermissionPairs)(
    "%s refuses them without %s and changes nothing",
    async (_, permission, operation) => {
      await signIn(world.a.operator);
      operatorHoldsAllExcept(permission);

      for (const input of refusedCallerInputs(operation)) {
        await expectRefused(() => operation.action(input), { ok: false, error: "auth.forbidden" });
      }
    },
  );
});

describe("memberAction (Q3)", () => {
  it.each(callers)("answers $name", async (caller) => {
    await caller.signIn(world);
    const memberId = caller.memberIdInA(world);

    if (memberId === null) {
      await expectRefused(() => fixtureMemberEchoAction({}), {
        ok: false,
        error: caller.memberActionRefusal ?? "auth.unauthenticated",
      });
    } else {
      await expect(fixtureMemberEchoAction({})).resolves.toEqual({ ok: true, data: { memberId } });
    }
  });
});

describe("the Operator registry", () => {
  it("has an entry for every operatorAction in src/features", () => {
    const { problems, operatorActionKeys } = findUnguardedExports(readSourceTree(appRoot));

    expect(problems).toEqual([]);
    expect(
      findUnregisteredOperatorActions(
        operatorActionKeys,
        operatorOperations.map((operation) => operation.key),
      ),
    ).toEqual([]);
  });

  it("names each action entry's named actions exactly as its source lists them", () => {
    const fromSource = (key: string) => {
      const [modulePath = ""] = key.split("#");
      const text = readFileSync(path.join(appRoot, modulePath), "utf8");
      return operatorActionPermissionsIn({ path: modulePath, text })[key];
    };
    const { operatorActionPermissions } = findUnguardedExports(readSourceTree(appRoot));

    for (const operation of operatorOperations) {
      if (operation.kind !== "action") continue;
      expect(operation.permissions, operation.key).toEqual(fromSource(operation.key));
      if (operation.key.startsWith("src/")) {
        expect(operation.permissions, operation.key).toEqual(
          operatorActionPermissions[operation.key],
        );
      }
    }
  });

  it("keys each entry by the module and export it holds", async () => {
    const keys = operatorOperations.map((operation) => operation.key);
    expect(new Set(keys).size).toBe(keys.length);

    for (const operation of operatorOperations) {
      const [modulePath = "", exportName = ""] = operation.key.split("#");
      const loaded = (await import(pathToFileURL(path.join(appRoot, modulePath)).href)) as Record<
        string,
        unknown
      >;
      expect(loaded[exportName], operation.key).toBeTypeOf("function");
      if (operation.kind === "action")
        expect(loaded[exportName], operation.key).toBe(operation.action);
    }
  });

  it("gives a target-taking action both target inputs", () => {
    for (const operation of operatorOperations) {
      if (operation.kind !== "action") continue;
      expect(Boolean(operation.crossOrgTargetInput), operation.key).toBe(
        Boolean(operation.missingTargetInput),
      );
    }
  });
});
