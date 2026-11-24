import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Integration tests run against a real PostgreSQL 18 started by Testcontainers, so they
// need Docker. They have their own config (and `npm run test:integration`) so that
// `npm test` and `npm run check` keep working without Docker.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)),
    },
  },
  test: {
    name: "web-integration",
    include: ["tests/integration/**/*.int.test.ts"],
    environment: "node",
    globalSetup: ["tests/integration/support/global-setup.ts"],
    setupFiles: [
      "tests/integration/support/test-database.ts",
      "tests/integration/support/next-request.ts",
    ],
    // Process Better Auth through Vite so its nextCookies plugin sees the mocked
    // `next/headers` (support/next-request.ts): sign-in and sign-out then set and clear
    // the session cookie in the test's cookie jar, as they do in a browser.
    server: { deps: { inline: [/better-auth/] } },
    // Starting the container and applying migrations happens once per run.
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
