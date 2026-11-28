import { fileURLToPath } from "node:url";
import { defineProject } from "vitest/config";

export default defineProject({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // `server-only` throws outside a React Server Components bundle; unit tests import
      // server modules directly (for example the env schema).
      "server-only": fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)),
    },
  },
  test: {
    name: "web",
    // prisma/: the demo data is checked before anyone seeds (demo self-host spec, E5).
    include: ["src/**/*.test.{ts,tsx}", "prisma/**/*.test.ts"],
    environment: "node",
  },
});
