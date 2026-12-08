// What the setup command reads from the install's files (club-setup first-install spec,
// Proposed Solution): the configuration files, the way the app loads them, and the
// committed migrations. Each takes its directory, so tests point it at fixtures.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

/**
 * The environment setup reads, built as the app builds it (`next.config.ts`): variables
 * already set win, then the root `.env.local`, then `.env`. Returns a new object and never
 * changes `process.env`.
 */
export function loadInstallEnv(
  rootDir: string,
  environment: Readonly<Record<string, string | undefined>>,
): Record<string, string | undefined> {
  const merged: Record<string, string | undefined> = { ...environment };
  for (const name of [".env.local", ".env"]) {
    const file = path.join(rootDir, name);
    if (!existsSync(file)) continue;
    for (const [key, value] of Object.entries(parseEnv(readFileSync(file, "utf8")))) {
      if (merged[key] === undefined) merged[key] = value;
    }
  }
  return merged;
}

/** The committed migrations: every directory in `prisma/migrations`, by name. */
export function listMigrationNames(migrationsDir: string): string[] {
  return readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}
