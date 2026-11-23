import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "prisma/config";

// One .env at the repository root serves Docker Compose, the Prisma CLI and Next.js.
// Variables already set in the environment (CI, containers) take precedence.
const rootEnv = path.join(import.meta.dirname, "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
