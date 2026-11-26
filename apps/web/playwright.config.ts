import { defineConfig, devices } from "@playwright/test";

// E2E smoke journeys against the built standalone server (`npm run build` first) and a
// throwaway PostgreSQL started by e2e/support/global-setup.ts. Needs Docker.
// One worker: every test shares one seeded database and the per-email sign-in throttle.
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/support/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    trace: "retain-on-failure",
    locale: "pl-PL",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
