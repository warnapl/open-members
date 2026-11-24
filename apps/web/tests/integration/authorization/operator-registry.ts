// Every Operator action and query, keyed by `module#export` (operator-only spec, section 4).
// Each entry holds the callable imported from that module, so the key and the function
// cannot drift apart. authorization-matrix.int.test.ts runs every entry for every caller,
// and fails when an `operatorAction` in `src/features` has no entry here.
//
// An Operator story adds its actions and queries here in the same PR (CODE_REVIEW.md).
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import type { WrappedAction } from "@/server/action-wrappers";
import type { OrgContext } from "@/server/org-context";
import { fixtureListProfileIds, fixtureRenameProfileAction } from "./fixtures";
import type { Row, Snapshot } from "./probes";
import type { World } from "./world";

export type ActionInput = Record<string, string>;

export interface ActionOperation {
  kind: "action";
  key: string;
  action: WrappedAction<unknown>;
  validInput(world: World): ActionInput;
  /** Asserts the exact successful change, so a no-op cannot pass as success. */
  expectEffect(world: World, before: Snapshot, after: Snapshot): void;
  /**
   * For an action that takes a target or related-record id: the valid input with a target
   * in Organization B, and with a well-formed id that does not exist. Both or neither.
   */
  crossOrgTargetInput?(world: World): ActionInput;
  missingTargetInput?(world: World): ActionInput;
  /** Repeats every case with the input encoded as `FormData`. */
  formData?: boolean;
}

export interface QueryOperation {
  kind: "query";
  key: string;
  run(ctx: OrgContext, world: World): Promise<unknown>;
  /** Exactly what the Operator of A must get. Must not be empty. */
  expectedForA(world: World): unknown;
}

export type OperatorOperation = ActionOperation | QueryOperation;

const FIXTURES = "tests/integration/authorization/fixtures.ts";
const RENAMED_TO = "Alina";

function firstRow(rows: readonly { id: string }[]): string {
  const [row] = rows;
  if (!row) throw new Error("The world has no rows in this Organization.");
  return row.id;
}

/** The snapshot with one profile renamed; its `updated_at` may change, nothing else. */
function withRenamedProfile(snapshot: Snapshot, profileId: string): Snapshot {
  const rename = (row: Row): Row =>
    row.id === profileId ? { ...row, first_name: RENAMED_TO, updated_at: expect.any(Date) } : row;
  return { ...snapshot, member_profiles: (snapshot.member_profiles ?? []).map(rename) };
}

export const operatorOperations: OperatorOperation[] = [
  {
    kind: "action",
    key: `${FIXTURES}#fixtureRenameProfileAction`,
    action: fixtureRenameProfileAction,
    validInput: (world) => ({ profileId: firstRow(world.a.rows), firstName: RENAMED_TO }),
    expectEffect(world, before, after) {
      const target = firstRow(world.a.rows);
      expect(before.member_profiles?.find((row) => row.id === target)?.first_name).not.toBe(
        RENAMED_TO,
      );
      expect(after).toEqual(withRenamedProfile(before, target));
    },
    crossOrgTargetInput: (world) => ({ profileId: firstRow(world.b.rows), firstName: RENAMED_TO }),
    missingTargetInput: () => ({ profileId: randomUUID(), firstName: RENAMED_TO }),
    formData: true,
  },
  {
    kind: "query",
    key: `${FIXTURES}#fixtureListProfileIds`,
    run: (ctx) => fixtureListProfileIds(ctx),
    expectedForA: (world) => world.a.profiles.map(({ id, firstName }) => ({ id, firstName })),
  },
];
