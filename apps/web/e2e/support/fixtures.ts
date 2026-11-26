// Playwright's `test` with the harness's server address and a sign-in helper. Every E2E
// file imports `test` and `expect` from here.
import { test as base, expect, type Page } from "@playwright/test";
import { e2eEnv } from "./env";

/** The demo seed's people (prisma/demo-seed.ts). */
export const DEMO = {
  ewa: "ewa@klub-gumowej-kaczki.example",
  kuba: "kuba@klub-gumowej-kaczki.example",
  ola: "skarbnik@klub-gumowej-kaczki.example",
} as const;

interface Fixtures {
  /** Fills the sign-in form like a user, with the run's demo password, and waits for `/me`. */
  signIn: (email: string) => Promise<void>;
}

export const test = base.extend<Fixtures>({
  // Playwright reads fixture dependencies from the destructuring pattern, so `{}` must stay.
  baseURL: async ({}, provide) => {
    await provide(e2eEnv("baseUrl"));
  },
  signIn: async ({ page }, provide) => {
    await provide((email) => signIn(page, email));
  },
});

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto("/sign-in");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Hasło").fill(e2eEnv("demoPassword"));
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/me$/);
}

export { expect };
