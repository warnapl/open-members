import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "prisma/config";

// Explicit variables win, then the root Neon override, then the local Compose defaults.
const explicitDatabaseUrl = process.env["DATABASE_URL"];
for (const name of [".env.local", ".env"]) {
  const envFile = path.join(import.meta.dirname, "../..", name);
  if (existsSync(envFile)) process.loadEnvFile(envFile);
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: explicitDatabaseUrl ?? process.env["DATABASE_URL_UNPOOLED"] ?? process.env["DATABASE_URL"],
  },
});
