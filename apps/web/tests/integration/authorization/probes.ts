// Shared assertions of the authorization matrix (operator-only spec, section 4). The
// matrix runs them on every registry entry; authorization-negative.int.test.ts proves that
// each one fails on a broken operation.
import { expect } from "vitest";
import { db } from "@/server/db";
import type { OrgContext } from "@/server/org-context";
import { redirectTarget } from "../support/next-request";
import type { ActionInput, ActionOperation, QueryOperation } from "./operator-registry";
import { B_MARKER, type World } from "./world";

export type Row = Record<string, unknown>;
/** Every application table's rows, keyed by table name, each table in a stable order. */
export type Snapshot = Record<string, Row[]>;

// Better Auth may refresh a session on lookup; migrations never change during a test.
const UNSNAPSHOTTED_TABLES = new Set(["sessions", "verifications", "_prisma_migrations"]);

/** `JSON.stringify` that writes a `bigint` (such as `amount_minor`) as its digits. */
export function stableJson(value: unknown): string {
  return (
    JSON.stringify(value, (_key, item: unknown) =>
      typeof item === "bigint" ? `${item}n` : item,
    ) ?? ""
  );
}

/** Reads every application table, so a refused call that writes anywhere is caught. */
export async function snapshotDatabase(): Promise<Snapshot> {
  const tables = await db.$queryRaw<{ table_name: string }[]>`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'
    ORDER BY table_name`;
  const snapshot: Snapshot = {};
  for (const { table_name: table } of tables) {
    if (UNSNAPSHOTTED_TABLES.has(table)) continue;
    // The name comes from the catalog, never from input.
    const rows = await db.$queryRawUnsafe<Row[]>(`SELECT * FROM "${table}"`);
    snapshot[table] = rows
      .map((row) => ({ key: stableJson(row), row }))
      .sort((left, right) => (left.key < right.key ? -1 : 1))
      .map(({ row }) => row);
  }
  return snapshot;
}

/** The rows that belong to one Organization, in every table. */
function organizationRows(snapshot: Snapshot, organizationId: string): Snapshot {
  return Object.fromEntries(
    Object.entries(snapshot).map(([table, rows]) => [
      table,
      rows.filter(
        (row) =>
          row.organization_id === organizationId ||
          (table === "organizations" && row.id === organizationId),
      ),
    ]),
  );
}

/** Ids that only Organization B's data carries. The shared cross account is left out. */
function organizationBIds(world: World): string[] {
  return [
    world.b.id,
    ...world.b.profiles.map((profile) => profile.id),
    world.b.operator.user.id,
    world.b.member.user.id,
    world.operatorOfBWithoutA.user.id,
    world.operatorOfBRoleOnly.user.id,
    ...world.b.transfers.map((transfer) => transfer.id),
  ];
}

export type Encoding = "object" | "FormData";

export function encode(input: ActionInput, encoding: Encoding): ActionInput | FormData {
  if (encoding === "object") return input;
  const form = new FormData();
  for (const [name, value] of Object.entries(input)) form.set(name, value);
  return form;
}

/** The call returns exactly `expected`, and no application table changes. */
export async function expectRefused(run: () => Promise<unknown>, expected: unknown): Promise<void> {
  const before = await snapshotDatabase();
  const result = await run();
  expect(result).toEqual(expected);
  expect(await snapshotDatabase(), "a refused call changed the database").toEqual(before);
}

/** The query returns exactly A's expected rows, not empty, with no B id or marker. */
export async function expectScopedRead(
  operation: QueryOperation,
  world: World,
  ctx: OrgContext,
): Promise<void> {
  const result = await operation.run(ctx, world);
  const serialized = stableJson(result);
  for (const id of organizationBIds(world)) {
    expect(serialized, `${operation.key} returned an id from Organization B`).not.toContain(id);
  }
  expect(serialized, `${operation.key} returned a value from Organization B`).not.toContain(
    B_MARKER,
  );
  const expected = operation.expectedForA(world);
  expect(["", "null", "[]", "{}"], "an empty expected result proves nothing").not.toContain(
    stableJson(expected),
  );
  expect(result).toEqual(expected);
}

export type WriteCase = "valid A input" | "organizationId of B" | "target in B";

/**
 * Runs one write case as the signed-in Operator of A:
 * - `valid A input`: succeeds (or redirects to `successRedirect`), `expectEffect` holds,
 *   and B is unchanged;
 * - `organizationId of B`: the same, because the field is stripped;
 * - `target in B`: the same `<area>.not_found` as a missing id, and nothing is written.
 */
export async function expectScopedWrite(
  operation: ActionOperation,
  world: World,
  writeCase: WriteCase,
  encoding: Encoding = "object",
): Promise<void> {
  const call = (input: ActionInput) => operation.action(encode(input, encoding));

  if (writeCase === "target in B") {
    if (!operation.crossOrgTargetInput || !operation.missingTargetInput) {
      throw new Error(`${operation.key} takes no target id.`);
    }
    const before = await snapshotDatabase();
    const missing = await call(operation.missingTargetInput(world));
    expect(missing).toEqual({ ok: false, error: expect.stringMatching(/\.not_found$/) });
    expect(await call(operation.crossOrgTargetInput(world))).toEqual(missing);
    expect(await snapshotDatabase(), "a refused write changed the database").toEqual(before);
    return;
  }

  const input =
    writeCase === "organizationId of B"
      ? { ...operation.validInput(world), organizationId: world.b.id }
      : operation.validInput(world);
  const before = await snapshotDatabase();
  if (operation.successRedirect) {
    // The action ends with `redirect()`: the snapshot is taken once the call settles.
    const target = await redirectTarget(call(input));
    const after = await snapshotDatabase();
    operation.expectEffect(world, before, after);
    expect(target, "the action redirected to the wrong place").toBe(
      operation.successRedirect(world, before, after),
    );
    expect(organizationRows(after, world.b.id), "Organization B changed").toEqual(
      organizationRows(before, world.b.id),
    );
    return;
  }
  const result = await call(input);
  const after = await snapshotDatabase();
  expect(result).toMatchObject({ ok: true });
  operation.expectResult?.(world, result);
  operation.expectEffect(world, before, after);
  expect(organizationRows(after, world.b.id), "Organization B changed").toEqual(
    organizationRows(before, world.b.id),
  );
}
