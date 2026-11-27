import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// Explicit variables win, then the root Neon override, then the local Compose defaults.
for (const name of [".env.local", ".env"]) {
  const envFile = path.join(import.meta.dirname, "../..", name);
  if (existsSync(envFile)) process.loadEnvFile(envFile);
}

const workerBuild = process.env.OPEN_MEMBERS_WORKER_BUILD === "1";

const nextConfig: NextConfig = {
  // Workerd can cancel Cache Components requests before the dynamic response resumes.
  cacheComponents: !workerBuild,
  partialPrefetching: !workerBuild,
  poweredByHeader: false,
  // Self-contained server bundle for the Docker image (ADR-0001).
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  // The core package ships TypeScript source inside the workspace (ADR-0002).
  transpilePackages: ["@open-members/core"],
  turbopack: {
    root: path.join(import.meta.dirname, "../.."),
    ...(workerBuild && {
      resolveAlias: {
        "@/generated/prisma/client": "./src/generated/prisma-worker/client.ts",
      },
    }),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
