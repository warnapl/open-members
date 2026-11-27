// Smoke journey: a Member signs in (sign-in spec, Q8; member card spec, PR 1); the Operator
// panel is „Zaplecze” at /backoffice, and /operator is gone (backoffice spec, D38, D45).
import type { Page } from "@playwright/test";
import { DEMO, expect, test } from "./support/fixtures";

function panelNav(page: Page) {
  return page.getByRole("navigation", { name: "Panel" });
}

test("the sign-in page shows the email and password form", async ({ page }) => {
  await page.goto("/sign-in");

  await expect(page.getByRole("heading", { level: 1, name: "Zaloguj się" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByLabel("Hasło")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zaloguj się" })).toBeVisible();
});

test("an anonymous visitor is sent to sign-in from both panels", async ({ page }) => {
  for (const path of ["/me", "/backoffice"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  }
});

test("there is no way to sign up", async ({ page }) => {
  await page.goto("/sign-in");
  const signUp = /rejestr|załóż konto|zarejestruj/i;
  await expect(page.getByRole("link", { name: signUp })).toHaveCount(0);
  await expect(page.getByRole("button", { name: signUp })).toHaveCount(0);

  const response = await page.goto("/sign-up");
  expect(response?.status()).toBe(404);
});

test("a Member signs in to their panel and cannot open the Operator panel", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ewa);

  const nav = panelNav(page);
  await expect(nav.getByRole("link", { name: "Mój panel" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Moje dane" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Zaplecze" })).toHaveCount(0);

  await page.goto("/backoffice");
  await expect(page).toHaveURL(/\/me$/);
});

test("an Operator opens „Zaplecze” from the navigation", async ({ page, signIn }) => {
  await signIn(DEMO.ola);

  await panelNav(page).getByRole("link", { name: "Zaplecze" }).click();
  await expect(page).toHaveURL(/\/backoffice$/);
  await expect(page).toHaveTitle("Zaplecze · Open Members");
  await expect(page.getByRole("heading", { level: 1, name: "Zaplecze" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Członkowie" })).toBeVisible();
});

test("an anonymous visitor gets the not-found page on /operator, with no redirect", async ({
  page,
}) => {
  const response = await page.goto("/operator");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveURL(/\/operator$/);
});

test("an Operator gets the not-found page on an old /operator URL, with no redirect", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);

  const response = await page.goto("/operator/transfers?page=2");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveURL(/\/operator\/transfers\?page=2$/);
});

test("signing out ends the session", async ({ page, signIn }) => {
  await signIn(DEMO.ewa);

  await panelNav(page).getByRole("button", { name: "Wyloguj" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  await page.goto("/me");
  await expect(page).toHaveURL(/\/sign-in$/);
});
