// Smoke journey: a Member signs in (sign-in spec, Q8; member card spec, PR 1).
import { expect, test } from "./support/fixtures";

test("the sign-in page shows the email and password form", async ({ page }) => {
  await page.goto("/sign-in");

  await expect(page.getByRole("heading", { level: 1, name: "Zaloguj się" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByLabel("Hasło")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zaloguj się" })).toBeVisible();
});
