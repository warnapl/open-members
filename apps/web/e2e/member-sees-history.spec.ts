// Journey: an Operator settles a shared Transfer and each Member sees only their own part
// (transfer history spec, Q4; engineering standards, Test placement: "member sees updated
// history"; the CSV-import step comes with #16). Ola, the Operator, is not a Member (D44).
// She settles Kuba's whole 2026, so his card shows a paid-through date, and 60 zł of Ewa's
// 2035. Ewa's oldest unpaid year stays 2026 at 120 zł and her card shows no date, which
// member-sees-card.spec.ts and settle-transfer.spec.ts check, whatever order the files run
// in. The date is typed, so the journey does not depend on today's year.
import type { Page } from "@playwright/test";
import { e2eEnv } from "./support/env";
import { DEMO, expect, test } from "./support/fixtures";

const SENDER = "ANNA PRZYKŁADOWA";
const TITLE = "Składka Kuba i Ewa";
const EMPTY = "Nie ma jeszcze rozliczonych wpłat. Przelew pojawi się tutaj po rozliczeniu.";

function history(page: Page) {
  return page.getByRole("table", { name: "Rozliczone wpłaty" });
}

function historyRows(page: Page) {
  return history(page).locator("tbody tr");
}

/**
 * Opens „Historia wpłat” from the panel navigation, then loads it afresh: a client-side
 * navigation keeps the pages visited before it in the document, hidden, and the checks below
 * read the whole document's text.
 */
async function openHistory(page: Page): Promise<void> {
  await page
    .getByRole("navigation", { name: "Panel" })
    .getByRole("link", { name: "Historia wpłat" })
    .click();
  await expect(page).toHaveURL(/\/me\/payments$/);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Historia wpłat" })).toBeVisible();
}

/** The page shows nothing of the whole Transfer: not its amount, Sender or title (Q2). */
async function expectNoWholeTransfer(page: Page): Promise<void> {
  const body = page.locator("body");
  await expect(body).not.toContainText("180,00 zł");
  await expect(body).not.toContainText(SENDER);
  await expect(body).not.toContainText(TITLE);
}

/** Signs in as another person: a signed-in visitor is sent away from the sign-in page. */
async function switchTo(page: Page, signIn: (email: string) => Promise<void>, email: string) {
  await page.context().clearCookies();
  await signIn(email);
}

/** One member's block of the settle form: picks the member and fills its first row. */
async function allocate(page: Page, member: string, year: string, amount: string): Promise<void> {
  await page.getByLabel("Członek", { exact: true }).selectOption({ label: member });
  await page.getByRole("button", { name: "Dodaj członka" }).click();
  const row = page.getByRole("group", { name: `${member}, wiersz 1` });
  await row.getByLabel("Rok").selectOption(year);
  await row.getByLabel("Kwota").fill(amount);
  await row.getByLabel("Kwota").press("Tab");
}

test("an Operator settles a shared Transfer and each Member sees only their own part", async ({
  page,
  signIn,
}) => {
  // 1. Ewa has nothing settled yet.
  await signIn(DEMO.ewa);
  await openHistory(page);
  await expect(page.getByText(EMPTY)).toBeVisible();
  await expect(history(page)).toHaveCount(0);

  // 2. Ola adds a 180 zł Transfer and settles it as 120 zł for Kuba's 2026 and 60 zł for
  // Ewa's 2035.
  await switchTo(page, signIn, DEMO.ola);
  // The form's fields are controlled: wait for the page's scripts before filling it.
  await page.goto("/backoffice/transfers/new", { waitUntil: "networkidle" });
  const transferDate = page.getByLabel("Data przelewu");
  await transferDate.fill("2026-11-20");
  await page.getByLabel("Kwota").fill("180,00");
  await page.getByLabel("Nadawca").fill(SENDER);
  await page.getByLabel("Tytuł").fill(TITLE);
  await expect(transferDate).toHaveValue("2026-11-20");
  await page.getByRole("button", { name: "Zapisz i rozlicz" }).click();
  await expect(page).toHaveURL(/\/settle\?from=new$/);
  await page.waitForLoadState("networkidle");

  // The picker offers Members only: Ola has no member profile (D37).
  await expect(
    page.getByLabel("Członek", { exact: true }).locator("option", { hasText: "Zając Ola" }),
  ).toHaveCount(0);
  await allocate(page, "Wiśniewski Kuba (#0002)", "2026", "120");
  await allocate(page, "Nowak Ewa (#0001)", "2035", "60");
  await page.getByRole("button", { name: "Zapisz rozliczenie" }).click();
  await expect(page).toHaveURL(/\/backoffice\/transfers\?settled=/);

  // 3. Kuba sees exactly his own 120 zł, and his card is paid through 2026.
  await switchTo(page, signIn, DEMO.kuba);
  await expect(
    page
      .getByRole("region", { name: "Karta członkowska" })
      .locator("dt", { hasText: "Składka opłacona do" })
      .locator("xpath=following-sibling::dd[1]"),
  ).toHaveText("31.12.2026");
  await openHistory(page);
  await expect(historyRows(page)).toHaveCount(1);
  const kubaRow = historyRows(page).first();
  await expect(kubaRow.getByRole("cell").nth(0)).toHaveText("20.11.2026");
  await expect(kubaRow.getByRole("cell").nth(1)).toHaveText("120,00 zł");
  await expect(kubaRow.getByRole("listitem")).toHaveText(["2026 – 120,00 zł"]);
  await expectNoWholeTransfer(page);

  // 4. Ewa sees exactly her own 60 zł, and cannot reach Kuba's history by naming his id.
  await switchTo(page, signIn, DEMO.ewa);
  await openHistory(page);
  await expect(historyRows(page)).toHaveCount(1);
  const ewaRow = historyRows(page).first();
  await expect(ewaRow.getByRole("cell").nth(1)).toHaveText("60,00 zł");
  await expect(ewaRow.getByRole("listitem")).toHaveText(["2035 – 60,00 zł"]);
  await expectNoWholeTransfer(page);

  const kubaId = e2eEnv("otherMemberId");
  await page.goto(`/me/payments?memberId=${kubaId}`);
  await expect(historyRows(page)).toHaveCount(1);
  await expect(page.locator("body")).not.toContainText("120,00 zł");

  const response = await page.goto(`/me/payments/${kubaId}`);
  expect(response?.status()).toBe(404);
  await expect(page.locator("body")).not.toContainText("120,00 zł");
  await expect(page.getByRole("listitem")).toHaveCount(0);
});
