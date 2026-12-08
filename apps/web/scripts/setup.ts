// `npm run setup` (club-setup first-install spec): sets up a fresh install. Only wires the
// outside world into `runSetupCli`, which calls these factories in its stages 1 and 2, after
// the parameters are parsed, so `--help` needs no configuration. Like `prisma/seed.ts`, it
// runs outside Next.js and creates its own Prisma client (`setup-database.ts`); app code
// still imports the client only through src/server/db.ts. Relative imports only: jiti does
// not read the `@/` alias.
import path from "node:path";
import { runSetupCli } from "../src/features/setup/cli";
import { listMigrationNames, loadInstallEnv } from "../src/features/setup/install-files";
import { errorSummary } from "../src/features/setup/messages";
import { openSetupDatabase } from "./setup-database";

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
    loadEnv: () => loadInstallEnv(repoRoot),
    // DATABASE_URL, as src/server/db.ts uses, never DATABASE_URL_UNPOOLED.
    openDatabase: openSetupDatabase,
    migrationNames: () => listMigrationNames(path.join(webRoot, "prisma/migrations")),
    signals: process,
  });
} catch (error) {
  // An unexpected error: its name and code only, never its message, which can hold values.
  console.error(`setup.failed: ${errorSummary(error)}`);
  process.exitCode = 1;
}
