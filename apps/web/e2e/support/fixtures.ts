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

/**
 * Where each demo person lands after signing in: the panel of their highest role (access
 * landing spec, D41). Ola is the seed's Operator; Ewa and Kuba are Members only.
 */
export const LANDING: Record<string, "/me" | "/backoffice"> = {
  [DEMO.ewa]: "/me",
  [DEMO.kuba]: "/me",
  [DEMO.ola]: "/backoffice",
};

/** Matches a page whose address is exactly this path, with no query or fragment. */
export function atPath(path: string): (url: URL) => boolean {
  return (url) => url.pathname === path && url.search === "" && url.hash === "";
}

interface Fixtures {
  /**
   * Fills the sign-in form like a user, with the run's demo password, and waits for exactly
   * that person's landing (`LANDING`), so a wrong landing fails every journey.
   */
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
  const landing = LANDING[email];
  if (!landing) throw new Error(`No expected landing for ${email}; add it to LANDING.`);
  await page.goto("/sign-in");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Hasło").fill(e2eEnv("demoPassword"));
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(atPath(landing));
}

export { expect };
