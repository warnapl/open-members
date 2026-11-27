import { DEMO, expect, test } from "./support/fixtures";

test.use({ colorScheme: "dark" });

test("settlement keeps invalid input and clears errors only after an edit", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);
  // The form's fields are controlled: a value typed before hydration is reset to the empty
  // state when React takes over, so wait for the page's scripts before filling it.
  await page.goto("/backoffice/transfers/new", { waitUntil: "networkidle" });
  const transferDate = page.getByLabel("Data przelewu");
  await transferDate.fill("2026-01-15");
  await page.getByLabel("Kwota").fill("200");
  await page.getByLabel("Nadawca").fill("Próba rozliczenia");
  await page.getByLabel("Tytuł").fill("Składka testowa");
  await expect(transferDate).toHaveValue("2026-01-15");
  await page.getByRole("button", { name: "Zapisz i rozlicz" }).click();
  await expect(page).toHaveURL(/\/settle\?from=new$/);

  const save = page.getByRole("button", { name: "Zapisz rozliczenie" });
  await save.click();
  const emptyError = page.getByText("Dodaj co najmniej jednego członka.");
  await expect(emptyError).toBeVisible();
  const picker = page.getByLabel("Członek", { exact: true });
  await expect(picker).toHaveCSS("color-scheme", "dark");
  await picker.selectOption({ label: "Nowak Ewa (#0001)" });
  await expect(emptyError).toBeVisible();
  await page.getByRole("button", { name: "Dodaj członka" }).click();
  await expect(picker).toBeFocused();
  await expect(emptyError).toBeHidden();

  await page.getByRole("button", { name: "Dodaj rok" }).click();
  const firstRow = page.getByRole("group", { name: /wiersz 1$/ });
  const secondRow = page.getByRole("group", { name: /wiersz 2$/ });
  await firstRow.getByLabel("Rok").selectOption("2026");
  await secondRow.getByLabel("Rok").selectOption("2027");
  const original = firstRow.getByLabel("Kwota");
  const destination = secondRow.getByLabel("Kwota");
  await destination.fill("20,001");
  await original.fill("200");
  await original.press("Tab");
  await expect(original).toHaveValue("200");
  await expect(destination).toHaveValue("20,001");

  await save.click();
  await expect(destination).toHaveAttribute("aria-invalid", "true");
  await expect(destination).toHaveValue("20,001");
  await destination.fill("20");
  await expect(destination).not.toHaveAttribute("aria-invalid", "true");
});
