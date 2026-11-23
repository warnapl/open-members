import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// One .env at the repository root serves Docker Compose, the Prisma CLI and Next.js.
// Variables already set in the environment (CI, containers) take precedence.
const rootEnv = path.join(import.meta.dirname, "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Self-contained server bundle for the Docker image (ADR-0001).
  output: "standalone",
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  // The core package ships TypeScript source inside the workspace (ADR-0002).
  transpilePackages: ["@open-members/core"],
  turbopack: {
    root: path.join(import.meta.dirname, "../.."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
