// The real `npm run setup` entry, started as npm starts it (`scripts/setup.mjs`): under jiti,
// outside Next.js and without this suite's aliases. It fails if anything the entry imports
// reads the `@/` alias or `server-only` (which throws there), as `env-schemas.ts` and
// `safe-error.ts` must not, and if the Prisma runtime breaks its own errors under jiti.
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { HELP } from "./messages";

const LAUNCHER = path.resolve(import.meta.dirname, "../../../scripts/setup.mjs");

async function setup(args: readonly string[], env: NodeJS.ProcessEnv = process.env) {
  return promisify(execFile)(process.execPath, [LAUNCHER, ...args], { encoding: "utf8", env })
    .then(({ stdout, stderr }) => ({ code: 0, stdout, stderr }))
    .catch((error: { code: number; stdout: string; stderr: string }) => error);
}

describe("the npm run setup entry", () => {
  it("loads every module and prints the help", async () => {
    const { code, stdout } = await setup(["--help"]);

    expect(code).toBe(0);
    expect(stdout).toBe(HELP);
  }, 60_000);

  it("reports an unreachable database by the Prisma error's name and code (E2)", async () => {
    const { code, stdout, stderr } = await setup(
      [...["--org-name", "Klub Testowy", "--email", "ola@example.org"], "--password-stdin"],
      {
        ...process.env,
        // Port 1 refuses at once; the variables win over the repository's .env files.
        DATABASE_URL: "postgresql://user:db-secret@127.0.0.1:1/db",
        OPEN_MEMBERS_ORG_SLUG: "klub-testowy",
        BETTER_AUTH_URL: "http://localhost:3000",
      },
    );

    expect(code).toBe(1);
    expect(stderr).toBe("setup.database_unavailable: PrismaClientKnownRequestError P2010\n");
    expect(stdout + stderr).not.toContain("db-secret");
  }, 60_000);
});
