// Smoke journey: a Member sees their card (member card spec, PR 2; engineering standards,
// Test placement). Ewa has no Settlement: the demo scene in member-sees-history.spec.ts
// settles her 2026 and Kuba's, checks Kuba's paid-through date, then deletes the Settlement
// again (D44: Ola, the seed's Operator, is not a Member and has no card).
import type { Page } from "@playwright/test";
import { e2eEnv } from "./support/env";
import { DEMO, expect, test } from "./support/fixtures";

function card(page: Page) {
  return page.getByRole("region", { name: "Karta członkowska" });
}

/** The `dd` that follows the `dt` with this label. */
function value(page: Page, label: string) {
  return card(page).locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");
}

test("a Member sees their own card with no paid-through date and no email", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ewa);

  await expect(page.getByRole("heading", { level: 1, name: "Mój panel" })).toBeVisible();
  await expect(value(page, "Numer członkowski")).toHaveText("#0001");
  await expect(value(page, "Imię i nazwisko")).toHaveText("Ewa Nowak");
  await expect(value(page, "Składka opłacona do")).toHaveText("brak opłaconej składki");
  await expect(page.locator("body")).not.toContainText(DEMO.ewa);
});

test("another Member's id in the address never shows their card", async ({ page, signIn }) => {
  const kubaId = e2eEnv("otherMemberId");
  await signIn(DEMO.ewa);

  await page.goto(`/me?memberId=${kubaId}`);
  await expect(value(page, "Numer członkowski")).toHaveText("#0001");
  await expect(value(page, "Imię i nazwisko")).toHaveText("Ewa Nowak");

  const response = await page.goto(`/me/${kubaId}`);
  expect(response?.status()).toBe(404);
  await expect(page.locator("body")).not.toContainText("Kuba");
  await expect(page.locator("body")).not.toContainText("#0002");
});
