import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";

// Keep in step with compose.yaml and the CI service image (ADR-0001).
const POSTGRES_IMAGE = "postgres:18.7";
// Migrated once per run; every test file gets its own copy (see test-database.ts).
const TEMPLATE_DATABASE = "open_members_template";

const webRoot = path.resolve(import.meta.dirname, "../../..");
// The Prisma CLI entry point, run with this Node binary so it works the same on every OS.
const prismaCli = createRequire(import.meta.url).resolve("prisma/build/index.js");

declare module "vitest" {
  export interface ProvidedContext {
    integrationDatabase: { adminUrl: string; templateDatabase: string };
  }
}

async function startPostgres(): Promise<StartedPostgreSqlContainer> {
  try {
    return await new PostgreSqlContainer(POSTGRES_IMAGE)
      .withDatabase(TEMPLATE_DATABASE)
      .withUsername("openmembers")
      .withPassword("openmembers-test-password")
      .start();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not start ${POSTGRES_IMAGE} with Testcontainers: ${reason}\n` +
        "Integration tests need a running Docker daemon (Docker Desktop on Windows and macOS) " +
        "and access to the image registry.",
      { cause: error },
    );
  }
}

/** Applies the committed migrations exactly as a deployment does. */
async function applyMigrations(databaseUrl: string): Promise<void> {
  await promisify(execFile)(process.execPath, [prismaCli, "migrate", "deploy"], {
    cwd: webRoot,
    // An explicit DATABASE_URL takes precedence over the root .env (prisma.config.ts).
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const container = await startPostgres();
  try {
    await applyMigrations(container.getConnectionUri());
  } catch (error) {
    await container.stop();
    throw error;
  }

  const adminUrl = new URL(container.getConnectionUri());
  adminUrl.pathname = "/postgres";
  project.provide("integrationDatabase", {
    adminUrl: adminUrl.toString(),
    templateDatabase: TEMPLATE_DATABASE,
  });

  return async () => {
    await container.stop();
  };
}
