// Runs before every integration test file, before the file's own imports are evaluated.
// Each file gets a fresh database copied from the migrated template, so files can run in
// parallel and never see each other's rows. App modules such as `@/server/db` read
// DATABASE_URL on first use and therefore connect to this file's database unchanged.
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { inject } from "vitest";

const { adminUrl, templateDatabase } = inject("integrationDatabase");
const databaseName = `open_members_test_${randomUUID().replaceAll("-", "")}`;

const admin = new Client({ connectionString: adminUrl });
await admin.connect();
try {
  // Both names are generated above, never user input.
  await admin.query(`CREATE DATABASE "${databaseName}" TEMPLATE "${templateDatabase}"`);
} finally {
  await admin.end();
}

const databaseUrl = new URL(adminUrl);
databaseUrl.pathname = `/${databaseName}`;

// Test-only values. The container and its databases are thrown away after the run.
process.env.DATABASE_URL = databaseUrl.toString();
process.env.BETTER_AUTH_SECRET = "integration-test-secret-not-used-anywhere-else-0123456789";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
// The configured Organization's slug; `buildConfiguredOrganization()` creates its row.
process.env.OPEN_MEMBERS_ORG_SLUG = "klub-testowy";
process.env.OPEN_MEMBERS_TRUST_PROXY = "0";
