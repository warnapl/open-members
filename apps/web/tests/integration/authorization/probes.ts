// Shared assertions of the authorization matrix (operator-only spec, section 4).
import { db } from "@/server/db";

export type Row = Record<string, unknown>;
/** Every application table's rows, keyed by table name, each table in a stable order. */
export type Snapshot = Record<string, Row[]>;

// Better Auth may refresh a session on lookup; migrations never change during a test.
const UNSNAPSHOTTED_TABLES = new Set(["sessions", "verifications", "_prisma_migrations"]);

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
      .map((row) => ({ key: JSON.stringify(row), row }))
      .sort((left, right) => (left.key < right.key ? -1 : 1))
      .map(({ row }) => row);
  }
  return snapshot;
}
