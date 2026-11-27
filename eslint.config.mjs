// @ts-check
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  globalIgnores([
    "**/node_modules/**",
    "**/.next/**",
    "**/.open-next/**",
    "**/.wrangler/**",
    "apps/web/worker-configuration.d.ts",
    "**/out/**",
    "**/dist/**",
    "**/coverage/**",
    "**/playwright-report/**",
    "**/test-results/**",
    "**/next-env.d.ts",
    "apps/web/src/generated/**",
    // Vendored agent skills (installed via skills-lock.json); kept identical to upstream.
    ".agents/**",
    ".claude/**",
  ]),

  ...nextVitals,
  ...nextTs,
  {
    settings: { next: { rootDir: "apps/web/" } },
  },

  // Type-aware rules for all TypeScript in the repo.
  {
    files: ["**/*.{ts,tsx,mts,cts}"],
    languageOptions: {
      parserOptions: {
        projectService: {
          // apps/web's tsconfig already includes its vitest.config.ts.
          allowDefaultProject: ["packages/*/vitest.config.ts"],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },

  // ADR-0002: the core package is pure domain logic. No I/O, no clock, no dependencies.
  {
    files: ["packages/core/src/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(?!\.{1,2}/)",
              message:
                "@open-members/core has no dependencies. Use relative imports only (ADR-0002).",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "Core performs no I/O (ADR-0002)." },
        { name: "process", message: "Core reads no environment (ADR-0002)." },
        { name: "console", message: "Core does not log; return results instead (ADR-0002)." },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: "Core never reads the clock. Pass today's date in as a parameter (ADR-0002).",
        },
        {
          selector: "MemberExpression[object.name='Date'][property.name='now']",
          message: "Core never reads the clock. Pass today's date in as a parameter (ADR-0002).",
        },
        {
          selector: "MemberExpression[object.name='Math'][property.name='random']",
          message: "Core must be deterministic (ADR-0002).",
        },
      ],
    },
  },
]);
