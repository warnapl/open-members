import "server-only";
import { db } from "./db";

export type DatabaseStatus = "ok" | "unavailable";

/** Checks that PostgreSQL answers a trivial query. Never exposes connection details. */
export async function checkDatabase(): Promise<DatabaseStatus> {
  try {
    await db.$queryRaw`SELECT 1`;
    return "ok";
  } catch (error) {
    console.error("Database health check failed:", error instanceof Error ? error.name : "unknown");
    return "unavailable";
  }
}
