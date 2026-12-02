// Journey: the demo scene (demo self-host spec; brief, Demo scenario; engineering standards,
// Test placement: "Operator imports CSV and settles; member sees updated history"). Ola, the
// Operator who is not a Member (D44), imports the 240 zł Transfer from the club's demo bank
// export, settles it as 120 zł for Ewa's 2026 and 120 zł for Kuba's with the rows the form
// opens with, filled in from the title (#87, one click), and each of them sees only their own
// 120 zł. Then Ola deletes the Transfer again, so
// member-sees-card.spec.ts and settle-transfer.spec.ts, on the same database, see an untouched
// Ewa and Kuba whatever order the files run in; `afterAll` does it if the journey stopped
// earlier (E11). The export's dates are fixed in November 2026, so nothing depends on today.
import path from "node:path";
import type { Page } from "@playwright/test";
import { Client } from "pg";
import { e2eEnv } from "./support/env";
import { memberSearch } from "./support/settle";
import { DEMO, expect, test } from "./support/fixtures";

const DEMO_EXPORT = path.resolve(
  import.meta.dirname,
  "../prisma/demo/wyciag-klub-gumowej-kaczki-2026-11.csv",
);
const SCENE = {
  sender: "ANNA NOWAK",
  title: "Składka 2026 Ewa Nowak i Kuba Wiśniewski",
  amount: "240,00 zł",
  date: "24.11.2026",
  // The row's line in the file: three account lines and the header come first.
  line: 5,
} as const;
const EWA = "Nowak Ewa (#0001)";
const KUBA = "Wiśniewski Kuba (#0002)";
const EMPTY = "Nie ma jeszcze rozliczonych wpłat. Przelew pojawi się tutaj po rozliczeniu.";

let sceneDeleted = false;

test.afterAll(async () => {
  if (sceneDeleted) return;
  // E11: remove the scene's Transfer, so the journeys after this one see Ewa and Kuba unpaid.
  const client = new Client({ connectionString: e2eEnv("databaseUrl") });
  await client.connect();
  try {
    const scene = "SELECT id FROM transfers WHERE sender = $1 AND title = $2";
    await client.query(`DELETE FROM allocations WHERE transfer_id IN (${scene})`, [
      SCENE.sender,
      SCENE.title,
    ]);
    await client.query("DELETE FROM transfers WHERE sender = $1 AND title = $2", [
      SCENE.sender,
      SCENE.title,
    ]);
  } finally {
    await client.end();
  }
});

function history(page: Page) {
  return page.getByRole("table", { name: "Rozliczone wpłaty" });
}

function historyRows(page: Page) {
  return history(page).locator("tbody tr");
}

function card(page: Page) {
  return page.getByRole("region", { name: "Karta członkowska" });
}

/** The `dd` that follows the card's `dt` with this label. */
function cardValue(page: Page, label: string) {
  return card(page).locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");
}

/**
 * The scene's row in the Transfer register. Visible rows only: after a client-side navigation
 * Next.js can keep the page before it in the document, hidden, such as the import preview with
 * the same Sender.
 */
function sceneRow(page: Page) {
  return page.locator("tbody tr", { hasText: SCENE.sender }).filter({ visible: true });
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
  await expect(body).not.toContainText(SCENE.amount);
  await expect(body).not.toContainText(SCENE.sender);
  await expect(body).not.toContainText(SCENE.title);
}

/** One Member's own history: exactly the scene's 120 zł for 2026. */
async function expectOwnShare(page: Page): Promise<void> {
  await openHistory(page);
  await expect(historyRows(page)).toHaveCount(1);
  const row = historyRows(page).first();
  await expect(row.getByRole("cell").nth(0)).toHaveText(SCENE.date);
  await expect(row.getByRole("cell").nth(1)).toHaveText("120,00 zł");
  await expect(row.getByRole("listitem")).toHaveText(["2026 – 120,00 zł"]);
  await expectNoWholeTransfer(page);
}

/** Signs in as another person: a signed-in visitor is sent away from the sign-in page. */
async function switchTo(page: Page, signIn: (email: string) => Promise<void>, email: string) {
  await page.context().clearCookies();
  await signIn(email);
}

/**
 * Opens „Przelewy” from the panel navigation and waits for the register. „Zaplecze” has its
 * own „Importuj z pliku CSV” shortcut, so the next step must not run while it still shows.
 */
async function openRegister(page: Page): Promise<void> {
  await page
    .getByRole("navigation", { name: "Panel" })
    .getByRole("link", { name: "Przelewy" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Przelewy" })).toBeVisible();
}

/** Checks the row the settle form opens with for a Member, filled in from the title. */
async function expectFilled(page: Page, member: string): Promise<void> {
  const row = page.getByRole("group", { name: `${member}, wiersz 1` });
  await expect(row.getByLabel("Rok")).toHaveValue("2026");
  await expect(row.getByLabel("Kwota")).toHaveValue("120,00");
}

test("the demo scene: Ola imports and settles the 240 zł Transfer, and Ewa and Kuba each see only their own 120 zł", async ({
  page,
  signIn,
}) => {
  // 1. Ewa has nothing settled yet.
  await signIn(DEMO.ewa);
  await openHistory(page);
  await expect(page.getByText(EMPTY)).toBeVisible();
  await expect(history(page)).toHaveCount(0);

  // 2. Ola loads the club's demo bank export; nothing is ticked until she ticks it.
  await switchTo(page, signIn, DEMO.ola);
  await openRegister(page);
  await page.getByRole("main").getByRole("link", { name: "Importuj z pliku CSV" }).click();
  await expect(page).toHaveURL(/\/backoffice\/transfers\/import$/);
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Plik CSV z banku").setInputFiles(DEMO_EXPORT);
  await page.getByRole("button", { name: "Wczytaj plik" }).click();
  await expect(page.getByText("Operacji w pliku: 10. Do wyboru: 7.")).toBeVisible();
  await expect(
    page.getByText(
      "Pominięto 3 operacje, których nie można zaimportować (w walucie innej niż PLN: 1; przelewy wychodzące lub zerowe: 2).",
    ),
  ).toBeVisible();
  const sceneBox = page.getByLabel(`Importuj operację z wiersza ${SCENE.line}`);
  await expect(sceneBox).not.toBeChecked();
  await sceneBox.check();
  await page.getByRole("button", { name: "Importuj zaznaczone (1)" }).click();
  await expect(page).toHaveURL(/\/backoffice\/transfers\?imported=1/);

  // 3. „Rozlicz” on it: the form opens with Ewa's and Kuba's 2026 at 120 zł each (#87).
  await expect(sceneRow(page)).toContainText("Nierozliczony");
  await sceneRow(page)
    .getByRole("link", { name: /^Rozlicz/ })
    .click();
  await expect(page).toHaveURL(/\/settle$/);
  await page.waitForLoadState("networkidle");
  const form = page.locator("main form").filter({ visible: true });
  await expect(
    page.getByText("Uzupełniono na podstawie tytułu i nadawcy. Sprawdź i zapisz."),
  ).toBeVisible();
  await expect(form.locator("fieldset legend")).toHaveText([EWA, KUBA]);
  await expectFilled(page, EWA);
  await expectFilled(page, KUBA);
  await expect(form.locator("fieldset").first()).toContainText("imię i nazwisko w tytule");
  await expect(page.getByText("Przypisano: 240,00 zł z 240,00 zł.")).toBeVisible();
  // The search still offers Members only: Ola has no member profile (D37).
  await expect(memberSearch(page)).toHaveAccessibleName("Dodaj członka");
  await memberSearch(page).fill("Zając Ola");
  await expect(page.getByText("Nie znaleziono członka.")).toBeVisible();
  await memberSearch(page).press("Escape");
  // One press saves the filled-in rows.
  await page.getByRole("button", { name: "Zapisz i zamknij" }).click();
  await expect(page).toHaveURL(/\/backoffice\/transfers\?settled=/);
  await expect(sceneRow(page)).toContainText("Rozliczony");

  // 4. Kuba sees exactly his own 120 zł, and his card is paid through 2026.
  await switchTo(page, signIn, DEMO.kuba);
  await expect(cardValue(page, "Składka opłacona do")).toHaveText("31.12.2026");
  await expectOwnShare(page);

  // 5. Ewa sees exactly her own 120 zł, and cannot reach Kuba's card or history by his id.
  await switchTo(page, signIn, DEMO.ewa);
  await expectOwnShare(page);

  const kubaId = e2eEnv("otherMemberId");
  await page.goto(`/me?memberId=${kubaId}`);
  await expect(cardValue(page, "Numer członkowski")).toHaveText("#0001");
  await page.goto(`/me/payments?memberId=${kubaId}`);
  await expect(historyRows(page)).toHaveCount(1);
  await expectNoWholeTransfer(page);

  const response = await page.goto(`/me/payments/${kubaId}`);
  expect(response?.status()).toBe(404);
  await expect(page.locator("body")).not.toContainText("120,00 zł");
  await expect(page.getByRole("listitem")).toHaveCount(0);

  // 6. Ola deletes the Transfer again; the preview names both Allocations and what reopens.
  await switchTo(page, signIn, DEMO.ola);
  await openRegister(page);
  await sceneRow(page).getByRole("link", { name: /^Usuń/ }).click();
  const goes = page.getByRole("table", { name: "Przypisania, które zostaną usunięte" });
  await expect(goes.locator("tbody tr")).toHaveText([
    /Nowak Ewa \(#0001\)\s*2026\s*120,00\s*zł/,
    /Wiśniewski Kuba \(#0002\)\s*2026\s*120,00\s*zł/,
  ]);
  for (const member of [EWA, KUBA]) {
    const line = page.getByRole("listitem").filter({ hasText: `${member}: ` });
    await expect(line).toContainText(`${member}: składka opłacona do 31.12.2026 → brak`);
    await expect(line).toContainText("Rok 2026 będzie znowu należny: 120,00 zł.");
  }
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Usuń przelew i jego przypisania" }).click();
  await expect(page).toHaveURL(/\/backoffice\/transfers\?deleted=1/);
  // The register is on screen before its rows are counted: no visible row is not enough.
  await expect(page.getByText("Przelew został usunięty.")).toBeVisible();
  await expect(sceneRow(page)).toHaveCount(0);
  sceneDeleted = true;
});
