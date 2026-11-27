// Runs once before the E2E tests (member card spec, PR 1). It starts a throwaway
// PostgreSQL with Testcontainers, applies the committed migrations, seeds the demo
// Organization with a password made for this run, and starts the built standalone server
// on a free port. It never touches the shared Compose database. The returned function is
// the teardown.
import { type ChildProcess, execFile, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, openSync, closeSync } from "node:fs";
import { cp, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { Client } from "pg";
import { POSTGRES_IMAGE } from "../../tests/support/postgres-image";
import { E2E_ENV } from "./env";

const DATABASE = "open_members_e2e";
// The demo seed's Organization (prisma/demo-seed.ts).
const ORGANIZATION_SLUG = "klub-gumowej-kaczki";
const HEALTH_TIMEOUT_MS = 30_000;
// The free port is released before the server binds it, so another process can take it
// in between. The server then exits with EADDRINUSE and the setup tries a new port.
const START_ATTEMPTS = 3;

const webRoot = path.resolve(import.meta.dirname, "../..");
const standaloneRoot = path.join(webRoot, ".next/standalone");
const standaloneApp = path.join(standaloneRoot, "apps/web");
const serverLog = path.join(webRoot, "test-results/e2e-server.log");

const resolve = createRequire(import.meta.url).resolve;
// CLI entry points, run with this Node binary so they work the same on every OS.
const prismaCli = resolve("prisma/build/index.js");
// jiti does not export its CLI file, so locate it from the package root (`npm run db:seed`).
const jitiCli = path.join(path.dirname(resolve("jiti/package.json")), "lib/jiti-cli.mjs");

const run = promisify(execFile);

function assertBuilt(): void {
  if (!existsSync(path.join(standaloneApp, "server.js"))) {
    throw new Error("No standalone build in apps/web/.next/standalone. Run `npm run build` first.");
  }
}

async function startPostgres(): Promise<StartedPostgreSqlContainer> {
  try {
    return await new PostgreSqlContainer(POSTGRES_IMAGE)
      .withDatabase(DATABASE)
      .withUsername("openmembers")
      .withPassword("openmembers-e2e-password")
      .start();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not start ${POSTGRES_IMAGE} with Testcontainers: ${reason}\n` +
        "E2E tests need a running Docker daemon (Docker Desktop on Windows and macOS) " +
        "and access to the image registry.",
      { cause: error },
    );
  }
}

/** Migrations exactly as a deployment applies them, then the demo seed runner. */
async function prepareDatabase(databaseUrl: string, demoPassword: string): Promise<void> {
  // Explicit variables take precedence over the root .env (prisma.config.ts, prisma/seed.ts).
  const env = { ...process.env, DATABASE_URL: databaseUrl };
  await run(process.execPath, [prismaCli, "migrate", "deploy"], { cwd: webRoot, env });
  await run(process.execPath, [jitiCli, "prisma/seed.ts"], {
    cwd: webRoot,
    env: {
      ...env,
      OPEN_MEMBERS_ALLOW_DEMO_SEED: "1",
      OPEN_MEMBERS_DEMO_PASSWORD: demoPassword,
    },
  });
}

/** Kuba's profile id, so the tests can put a real other Member's id in the address. */
async function otherMemberId(databaseUrl: string): Promise<string> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const { rows } = await client.query<{ id: string }>(
      `SELECT p.id FROM member_profiles p
         JOIN organizations o ON o.id = p.organization_id
        WHERE o.slug = $1 AND p.membership_number = 2`,
      [ORGANIZATION_SLUG],
    );
    const id = rows[0]?.id;
    if (!id) throw new Error("The demo seed did not create Member #2.");
    return id;
  } finally {
    await client.end();
  }
}

/** A port the OS reports as free right now. */
async function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "localhost", () => {
      const address = probe.address();
      probe.close(() => {
        if (address && typeof address === "object") resolvePort(address.port);
        else reject(new Error("Could not read the free port."));
      });
    });
  });
}

/** `next build` leaves the static assets outside the standalone tree. */
async function copyStaticAssets(): Promise<void> {
  await cp(path.join(webRoot, ".next/static"), path.join(standaloneApp, ".next/static"), {
    recursive: true,
  });
}

/** The standalone server, as the earlier specs' manual QA launched it. */
function startServer(port: number, databaseUrl: string): ChildProcess {
  mkdirSync(path.dirname(serverLog), { recursive: true });
  const log = openSync(serverLog, "w");
  try {
    return spawn(process.execPath, [path.join(standaloneApp, "server.js")], {
      cwd: standaloneApp,
      // Explicit values, so a developer's environment or .env cannot change the app under test.
      env: {
        ...process.env,
        NODE_ENV: "production",
        NEXT_TELEMETRY_DISABLED: "1",
        PORT: String(port),
        HOSTNAME: "localhost",
        DATABASE_URL: databaseUrl,
        BETTER_AUTH_SECRET: randomBytes(32).toString("base64url"),
        BETTER_AUTH_URL: `http://localhost:${port}`,
        OPEN_MEMBERS_ORG_SLUG: ORGANIZATION_SLUG,
        OPEN_MEMBERS_TRUST_PROXY: "0",
      },
      stdio: ["ignore", log, log],
    });
  } finally {
    // The child holds its own handle.
    closeSync(log);
  }
}

async function waitForHealth(baseUrl: string, server: ChildProcess): Promise<void> {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      const log = await readFile(serverLog, "utf8");
      if (log.includes("EADDRINUSE")) throw new PortInUseError();
      throw new Error(`The server exited with code ${server.exitCode}. See ${serverLog}.`);
    }
    try {
      // A per-request limit, so a server that accepts but stalls cannot outlast the deadline.
      const response = await fetch(`${baseUrl}/healthz`, { signal: AbortSignal.timeout(2_000) });
      const body = (await response.json()) as { database?: unknown };
      if (body.database === "ok") return;
    } catch {
      // Not listening yet.
    }
    await new Promise((wait) => setTimeout(wait, 250));
  }
  throw new Error(`The server was not healthy within 30 seconds. See ${serverLog}.`);
}

class PortInUseError extends Error {
  constructor() {
    super(`Another process took the server's port. See ${serverLog}.`);
    this.name = "PortInUseError";
  }
}

/** Starts the server on a free port until it is healthy, trying a new port if one is taken. */
async function startHealthyServer(
  databaseUrl: string,
): Promise<{ server: ChildProcess; baseUrl: string }> {
  await copyStaticAssets();
  for (let attempt = 1; ; attempt++) {
    const port = await freePort();
    const baseUrl = `http://localhost:${port}`;
    const server = startServer(port, databaseUrl);
    try {
      await waitForHealth(baseUrl, server);
      return { server, baseUrl };
    } catch (error) {
      await stopServer(server);
      if (!(error instanceof PortInUseError) || attempt === START_ATTEMPTS) throw error;
    }
  }
}

async function stopServer(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null || server.signalCode !== null) return;
  const exited = new Promise((done) => server.once("exit", done));
  server.kill();
  await exited;
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  assertBuilt();
  const container = await startPostgres();
  let server: ChildProcess | undefined;
  const teardown = async () => {
    if (server) await stopServer(server);
    await container.stop();
  };

  try {
    const databaseUrl = container.getConnectionUri();
    const demoPassword = randomBytes(18).toString("base64url");
    await prepareDatabase(databaseUrl, demoPassword);
    const otherMember = await otherMemberId(databaseUrl);

    const started = await startHealthyServer(databaseUrl);
    server = started.server;
    const { baseUrl } = started;

    // Read only by the test harness (fixtures.ts), never by the app. Workers inherit them.
    process.env[E2E_ENV.baseUrl] = baseUrl;
    process.env[E2E_ENV.demoPassword] = demoPassword;
    process.env[E2E_ENV.otherMemberId] = otherMember;
    process.env[E2E_ENV.databaseUrl] = databaseUrl;
  } catch (error) {
    await teardown();
    throw error;
  }

  return teardown;
}
