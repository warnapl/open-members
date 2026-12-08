// `npm run setup` (club-setup first-install spec): sets up a fresh install. Only wires the
// outside world into `runSetupCli`, which calls these factories in its stages 1 and 2, after
// the parameters are parsed, so `--help` needs no configuration. Like `prisma/seed.ts`, it
// runs outside Next.js and creates its own Prisma client; app code still imports the client
// only through src/server/db.ts. Relative imports only: jiti does not read the `@/` alias.
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { runSetupCli } from "../src/features/setup/cli";
import { listMigrationNames, loadInstallEnv } from "../src/features/setup/install-files";
import { checkSetupDatabase, runSetup } from "../src/features/setup/run-setup";
import { PrismaClient } from "../src/generated/prisma/client";

const webRoot = path.join(import.meta.dirname, "..");
const repoRoot = path.join(webRoot, "../..");

try {
  process.exitCode = await runSetupCli({
    argv: process.argv.slice(2),
    stdin: process.stdin,
    stdout: process.stdout,
    stderr: process.stderr,
    now: () => new Date(),
    // The app's order: set variables, then the root .env.local, then .env (next.config.ts).
    loadEnv: () => loadInstallEnv(repoRoot, process.env),
    // DATABASE_URL, as src/server/db.ts uses, never DATABASE_URL_UNPOOLED.
    openDatabase: (databaseUrl) => {
      const client = new PrismaClient({
        adapter: new PrismaPg({ connectionString: databaseUrl }),
      });
      return {
        check: (migrationNames) => checkSetupDatabase(client, migrationNames),
        write: (input, now) => runSetup(client, input, now),
        close: () => client.$disconnect(),
      };
    },
    migrationNames: () => listMigrationNames(path.join(webRoot, "prisma/migrations")),
    signals: process,
  });
} catch (error) {
  // An unexpected error: its name only, never its message, which can hold values.
  console.error("setup.failed", error instanceof Error ? error.name : "unknown");
  process.exitCode = 1;
}
