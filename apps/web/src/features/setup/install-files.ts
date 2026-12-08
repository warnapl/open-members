// What the setup command reads from the install's files (club-setup first-install spec,
// Proposed Solution): the configuration files, the way the app loads them, and the
// committed migrations. Each takes its directory, so tests point it at fixtures.
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

/**
 * Loads the root `.env.local`, then `.env`, into `process.env` with the call `next.config.ts`
 * makes, so setup reads what the app reads: variables already set win, and on Windows a name
 * matches in any letter case, as it does for the app. A copy into a plain object would lose
 * that. Returns `process.env`.
 */
export function loadInstallEnv(rootDir: string): NodeJS.ProcessEnv {
  for (const name of [".env.local", ".env"]) {
    const file = path.join(rootDir, name);
    if (existsSync(file)) process.loadEnvFile(file);
  }
  return process.env;
}

/** The committed migrations: every directory in `prisma/migrations`, by name. */
export function listMigrationNames(migrationsDir: string): string[] {
  return readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}
