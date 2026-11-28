// `npm run db:seed`: seeds the local demo Organization (prisma/demo-seed.ts).
// Like prisma.config.ts, this runs outside Next.js, so it creates its own Prisma client;
// app code still imports the client only through src/server/db.ts.
import { existsSync } from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  readSeedConfig,
  runDemoSeed,
  SeedConflictError,
  SeedInvalidHistoryError,
  seedSummary,
} from "./demo-seed";

// One .env at the repository root; variables already set in the environment win.
const rootEnv = path.join(import.meta.dirname, "../../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

// Operator-without-membership spec, Q4: no legacy handling, the database is recreated.
const LEGACY_DEMO_DATABASE =
  "This demo database was seeded before D44 (Ola, the demo Operator, is no longer a Member). " +
  "Recreate the local demo database, apply the migrations and run the seed again.";

async function main(): Promise<number> {
  let config;
  try {
    // Before connecting: without the opt-in nothing touches the database.
    config = readSeedConfig(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "seed.not_allowed");
    return 1;
  }

  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    for (const line of seedSummary(await runDemoSeed(db, config))) console.log(line);
    return 0;
  } catch (error) {
    // Never print values (emails, names): only the conflict key type or the error name.
    if (error instanceof SeedConflictError) {
      console.error(error.message);
      if (error.keyType === "legacy") console.error(LEGACY_DEMO_DATABASE);
    } else if (error instanceof SeedInvalidHistoryError) console.error(error.message);
    else console.error("seed.failed", error instanceof Error ? error.name : "unknown");
    return 1;
  } finally {
    await db.$disconnect();
  }
}

process.exitCode = await main();
