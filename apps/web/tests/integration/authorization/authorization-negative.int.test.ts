// The probes must fail on broken operations (operator-only spec, section 4), so a later
// change cannot quietly turn a check off. None of these fixtures is in the registry.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { requirePermission } from "@/server/guards";
import { testRequest } from "../support/next-request";
import { signInAs } from "../support/sessions";
import {
  fixtureMisdirectTransferAction,
  fixtureNoopRenameAction,
  fixtureNoopSaveTransferAction,
  fixtureRenameProfileAction,
  fixtureUnscopedListProfileIds,
  fixtureUnscopedRenameAction,
} from "./fixtures";
import { operatorOperations, type ActionOperation, type QueryOperation } from "./operator-registry";
import { expectRefused, expectScopedRead, expectScopedWrite, snapshotDatabase } from "./probes";
import { buildWorld, type World } from "./world";

const renameEntry = operatorOperations.find(
  (operation): operation is ActionOperation =>
    operation.kind === "action" && operation.key.endsWith("#fixtureRenameProfileAction"),
);
const listEntry = operatorOperations.find(
  (operation): operation is QueryOperation =>
    operation.kind === "query" && operation.key.endsWith("#fixtureListProfileIds"),
);
const createTransferEntry = operatorOperations.find(
  (operation): operation is ActionOperation =>
    operation.kind === "action" && operation.key.endsWith("#createTransferAction"),
);
if (!renameEntry || !listEntry || !createTransferEntry) {
  throw new Error("The registry lost an entry these tests use.");
}

let world: World;

beforeEach(async () => {
  testRequest.reset();
  vi.restoreAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  world = await buildWorld();
  await signInAs(world.a.operator.user.email, world.a.operator.password);
});

afterAll(async () => {
  await db.$disconnect();
});

/** The probe must throw an assertion error, not pass and not crash for another reason. */
async function expectProbeToFail(probe: Promise<void>): Promise<void> {
  const error = await probe.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error, "the probe passed a broken operation").toBeInstanceOf(Error);
  expect((error as Error).name).toBe("AssertionError");
}

describe("the negative fixtures", () => {
  it("are not in the Operator registry", () => {
    const negative = operatorOperations.filter((operation) =>
      /#fixture(?:Unscoped|Noop|Misdirect)/.test(operation.key),
    );

    expect(negative).toEqual([]);
  });
});

describe("expectScopedRead", () => {
  it("passes the scoped query", async () => {
    await expectScopedRead(listEntry, world, await requirePermission("members.view"));
  });

  it("fails a query without the Organization filter", async () => {
    const unscoped = { ...listEntry, run: fixtureUnscopedListProfileIds };

    await expectProbeToFail(
      expectScopedRead(unscoped, world, await requirePermission("members.view")),
    );
  });

  it("fails a leak even when the expected rows include it", async () => {
    const unscoped = {
      ...listEntry,
      run: fixtureUnscopedListProfileIds,
      expectedForA: () =>
        [...world.a.profiles, ...world.b.profiles]
          .map(({ id, firstName }) => ({ id, firstName }))
          .sort((left, right) => (left.id < right.id ? -1 : 1)),
    };

    await expectProbeToFail(
      expectScopedRead(unscoped, world, await requirePermission("members.view")),
    );
  });
});

describe("expectScopedWrite", () => {
  it("fails an action that finds its target by id only", async () => {
    const unscoped = { ...renameEntry, action: fixtureUnscopedRenameAction };

    await expectProbeToFail(expectScopedWrite(unscoped, world, "target in B"));
  });

  it("fails an action that reports success without writing", async () => {
    const noop = { ...renameEntry, action: fixtureNoopRenameAction };

    await expectProbeToFail(expectScopedWrite(noop, world, "valid A input"));
  });

  it("passes the real createTransferAction, which redirects to the new row", async () => {
    await expectScopedWrite(createTransferEntry, world, "valid A input");
  });

  it("fails a redirect to a new Transfer that was never saved", async () => {
    const noop = { ...createTransferEntry, action: fixtureNoopSaveTransferAction };

    await expectProbeToFail(expectScopedWrite(noop, world, "valid A input"));
  });

  it("fails a save that redirects to another id", async () => {
    const misdirect = { ...createTransferEntry, action: fixtureMisdirectTransferAction };

    await expectProbeToFail(expectScopedWrite(misdirect, world, "valid A input"));
  });
});

describe("an Operator of B by role only, in A (operator-without-membership spec, E7)", () => {
  it("is answered auth.unauthenticated and changes nothing, organization_roles included", async () => {
    testRequest.reset();
    await signInAs(world.operatorOfBRoleOnly.user.email, world.operatorOfBRoleOnly.password);

    expect(Object.keys(await snapshotDatabase())).toContain("organization_roles");
    await expectRefused(() => fixtureRenameProfileAction(renameEntry.validInput(world)), {
      ok: false,
      error: "auth.unauthenticated",
    });
  });
});

describe("expectRefused", () => {
  it("fails a call that is not refused", async () => {
    await expectProbeToFail(
      expectRefused(() => fixtureRenameProfileAction(renameEntry.validInput(world)), {
        ok: false,
        error: "auth.forbidden",
      }),
    );
  });

  it("fails a refusal that still writes", async () => {
    const writesThenRefuses = async () => {
      await db.memberProfile.updateMany({
        where: { organizationId: world.b.id },
        data: { lastName: "Zmienione" },
      });
      return { ok: false, error: "auth.forbidden" };
    };

    await expectProbeToFail(
      expectRefused(writesThenRefuses, { ok: false, error: "auth.forbidden" }),
    );
  });
});
