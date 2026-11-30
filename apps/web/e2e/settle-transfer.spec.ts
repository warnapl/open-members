import type { Page } from "@playwright/test";
import { DEMO, expect, test } from "./support/fixtures";

test.use({ colorScheme: "dark" });

/** Adds an unsettled Transfer through „Zapisz i rozlicz” and lands on its settle screen. */
async function newTransferToSettle(page: Page, transfer: { date: string; amount: string }) {
  // The form's fields are controlled: a value typed before hydration is reset to the empty
  // state when React takes over, so wait for the page's scripts before filling it.
  await page.goto("/backoffice/transfers/new", { waitUntil: "networkidle" });
  const transferDate = page.getByLabel("Data przelewu");
  await transferDate.fill(transfer.date);
  await page.getByLabel("Kwota").fill(transfer.amount);
  await page.getByLabel("Nadawca").fill("Próba rozliczenia");
  await page.getByLabel("Tytuł").fill("Składka testowa");
  await expect(transferDate).toHaveValue(transfer.date);
  await page.getByRole("button", { name: "Zapisz i rozlicz" }).click();
  await expect(page).toHaveURL(/\/settle\?from=new$/);
}

/** The settle form's own status region (the arrival notice is another one). */
const announcement = (page: Page) => page.locator("form p[role=status]");

test("settlement keeps invalid input and clears errors only after an edit", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);
  await newTransferToSettle(page, { date: "2026-01-15", amount: "200" });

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

  // #24: Ewa's oldest unpaid year is offered, and „Dodaj rok” offers the next one.
  const firstRow = page.getByRole("group", { name: /wiersz 1$/ });
  const secondRow = page.getByRole("group", { name: /wiersz 2$/ });
  const original = firstRow.getByLabel("Kwota");
  const destination = secondRow.getByLabel("Kwota");
  await expect(firstRow.getByLabel("Rok")).toHaveValue("2026");
  await expect(original).toHaveValue("120,00");
  await page.getByRole("button", { name: "Dodaj rok" }).click();
  await expect(secondRow.getByLabel("Rok")).toHaveValue("2027");
  await expect(destination).toHaveValue("80,00");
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

test("settlement offers each Member's oldest unpaid year and swaps a block's Member (#24)", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);
  await newTransferToSettle(page, { date: "2026-03-10", amount: "300" });

  const picker = page.getByLabel("Członek", { exact: true });
  const addMember = page.getByRole("button", { name: "Dodaj członka" });
  // Members only: Ola, the Operator, has no member profile (operator-without-membership spec).
  await expect(picker.locator("option", { hasText: "Zając Ola" })).toHaveCount(0);
  await picker.selectOption({ label: "Nowak Ewa (#0001)" });
  await addMember.click();
  await expect(announcement(page)).toHaveText(
    "Dodano: Nowak Ewa (#0001). Proponowany rok 2026: 120,00 zł.",
  );

  // The block keeps its place and its focus when its Member changes.
  const ewa = page.getByRole("group", { name: "Nowak Ewa (#0001)", exact: true });
  const kuba = page.getByRole("group", { name: "Wiśniewski Kuba (#0002)", exact: true });
  await expect(ewa.getByLabel("Rok")).toHaveValue("2026");
  const selector = page.getByLabel("Zmień członka").first();
  await selector.focus();
  await selector.selectOption({ label: "Wiśniewski Kuba (#0002)" });
  await expect(selector).toBeFocused();
  await expect(ewa).toHaveCount(0);
  // The demo scene (member-sees-history.spec.ts) deletes its Settlement again, so Kuba's
  // oldest unpaid year is 2026 whichever journey ran first (R04).
  await expect(kuba.getByLabel("Rok")).toHaveValue("2026");
  await expect(kuba.getByLabel("Kwota")).toHaveValue("120,00");
  await expect(announcement(page)).toHaveText(
    "Zmieniono członka na: Wiśniewski Kuba (#0002). Proponowany rok 2026: 120,00 zł.",
  );
  await expect(picker.locator("option", { hasText: "Nowak Ewa (#0001)" })).toBeEnabled();
  await expect(picker.locator("option", { hasText: "Wiśniewski Kuba (#0002)" })).toBeDisabled();

  // Ewa again, as the second block.
  await picker.selectOption({ label: "Nowak Ewa (#0001)" });
  await addMember.click();
  await expect(ewa.getByLabel("Rok")).toHaveValue("2026");
  await expect(ewa.getByLabel("Kwota")).toHaveValue("120,00");
  await expect(page.getByText("Przypisano: 240,00 zł z 300,00 zł.")).toBeVisible();

  // Q5: Ewa's second row cannot take 2026 again.
  await ewa.getByRole("button", { name: "Dodaj rok" }).click();
  const second = page.getByRole("group", { name: "Nowak Ewa (#0001), wiersz 2" });
  await expect(second.getByLabel("Rok")).toHaveValue("2027");
  await expect(second.getByLabel("Kwota")).toHaveValue("60,00");
  await expect(second.getByLabel("Rok").locator('option[value="2026"]')).toBeDisabled();
  await expect(second.getByLabel("Rok").locator('option[value="2026"]')).toHaveText(
    "2026 (należne 120,00 zł) – już wybrany",
  );
});

test("Enter in an amount field submits the settle form", async ({ page, signIn }) => {
  await signIn(DEMO.ola);
  await newTransferToSettle(page, { date: "2026-04-10", amount: "200" });

  await page.getByLabel("Członek", { exact: true }).selectOption({ label: "Nowak Ewa (#0001)" });
  await page.getByRole("button", { name: "Dodaj członka" }).click();
  const amount = page.getByRole("group", { name: /wiersz 1$/ }).getByLabel("Kwota");
  await expect(amount).toHaveValue("120,00");

  await amount.press("Enter");
  await expect(
    page.getByText("Przypisz całą kwotę przelewu. Pozostało do przypisania: 80,00 zł."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/settle\?from=new$/);
});
