// Settling in order (#87 spec, Phase 2): „Rozliczaj po kolei”, „Pomiń”, „Zapisz i przejdź do
// następnego”, the queue pane from `lg` and the completion state, at 390 and 1440 px. The
// E2E database is shared, so counts are taken relative to what is unsettled before the run.
import type { Page } from "@playwright/test";
import { DEMO, expect, test } from "./support/fixtures";
import { chooseMember } from "./support/settle";

/** Three Transfers dated after every other one the journeys leave unsettled. */
const RUN = [
  { date: "2026-11-28", shown: "28.11.2026", sender: "Kolejka pierwsza" },
  { date: "2026-11-29", shown: "29.11.2026", sender: "Kolejka druga" },
  { date: "2026-11-30", shown: "30.11.2026", sender: "Kolejka trzecia" },
] as const;

async function unsettledCount(page: Page): Promise<number> {
  await page.goto("/backoffice/transfers");
  const text = await page.getByText(/^Nierozliczone: \d+$/).textContent();
  return Number(/\d+/.exec(text ?? "")?.[0]);
}

/** Saves an unsettled 120 zł Transfer through the add form. */
async function addTransfer(page: Page, transfer: (typeof RUN)[number]): Promise<void> {
  await page.goto("/backoffice/transfers/new", { waitUntil: "networkidle" });
  const date = page.getByLabel("Data przelewu");
  await date.fill(transfer.date);
  await page.getByLabel("Kwota").fill("120");
  await page.getByLabel("Nadawca").fill(transfer.sender);
  await page.getByLabel("Tytuł").fill("Składka w kolejce");
  await expect(date).toHaveValue(transfer.date);
  await page.getByRole("button", { name: "Zapisz przelew" }).click();
  await expect(page).toHaveURL(/\/backoffice\/transfers\?saved=/);
}

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
/**
 * Text on the page now on screen. A client navigation keeps the page it left in the DOM,
 * hidden, so a locator by text alone could match both.
 */
const shown = (page: Page, text: string | RegExp) => page.getByText(text).filter({ visible: true });
/** The open Transfer's Sender, in its details list (the queue pane lists Senders too). */
const sender = (page: Page) =>
  page
    .locator("main dl")
    .getByText(/^Kolejka /)
    .filter({ visible: true });
const queuePane = (page: Page) => page.getByRole("navigation", { name: "Do rozliczenia" });

/** Gives the open Transfer's 120 zł to Łukasz, whose dues no other journey reads. */
async function settleToLukasz(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
  await chooseMember(page, "Michalski Łukasz (#0018)", "michalski");
  const amount = page.getByRole("group", { name: /wiersz 1$/ }).getByLabel("Kwota");
  await amount.fill("120");
  await amount.press("Tab");
  await expect(shown(page, "Przypisano: 120,00 zł z 120,00 zł.")).toBeVisible();
  await page.getByRole("button", { name: "Zapisz i przejdź do następnego" }).click();
}

async function noHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

test("an Operator skips one Transfer, settles the rest in order and reaches the end of the list", async ({
  page,
  signIn,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(DEMO.ola);
  const before = await unsettledCount(page);
  for (const transfer of RUN) await addTransfer(page, transfer);
  const total = before + 3;

  // From the overview: the oldest unsettled Transfer opens, as the first of all of them.
  await page.goto("/backoffice");
  await page.getByRole("link", { name: "Rozliczaj po kolei" }).click();
  await expect(page).toHaveURL(/\/backoffice\/transfers\/[0-9a-f-]+\/settle$/);
  await expect(shown(page, `Przelew 1 z ${total} nierozliczonych`)).toBeVisible();

  // A row's „Rozlicz” opens that Transfer, and the run continues after it. At 390 px the
  // queue pane is hidden and the progress line stays.
  await page.goto("/backoffice/transfers");
  await page.getByRole("link", { name: `Rozlicz przelew z ${RUN[0].shown} na 120,00 zł` }).click();
  await expect(heading(page)).toBeFocused();
  await expect(sender(page)).toHaveText(RUN[0].sender);
  await expect(shown(page, `Przelew ${before + 1} z ${total} nierozliczonych`)).toBeVisible();
  await expect(queuePane(page)).toBeHidden();
  await noHorizontalScroll(page);
  const primary = page.getByRole("button", { name: "Zapisz i przejdź do następnego" });
  const close = page.getByRole("button", { name: "Zapisz i zamknij" });
  const skip = page.getByRole("link", { name: "Pomiń" });
  await expect(primary).toBeInViewport();
  // Below 520 px of form width the primary action takes the full width; the others share a row.
  const [primaryBox, closeBox, skipBox] = await Promise.all(
    [primary, close, skip].map((control) => control.boundingBox()),
  );
  expect(closeBox?.y).toBeGreaterThan((primaryBox?.y ?? 0) + (primaryBox?.height ?? 0) - 1);
  expect(Math.round(closeBox?.y ?? 0)).toBe(Math.round(skipBox?.y ?? -1));
  expect(primaryBox?.width).toBeGreaterThan((closeBox?.width ?? 0) * 1.5);

  // Skip: the next Transfer opens; the skipped one is still unsettled and counted earlier.
  await skip.click();
  await expect(sender(page)).toHaveText(RUN[1].sender);
  await expect(shown(page, `Przelew ${before + 2} z ${total} nierozliczonych`)).toBeVisible();
  await expect(shown(page, `Wcześniej na liście: ${before + 1}`)).toBeVisible();
  // The left Transfer's page stays in the DOM, hidden; its controls must not take focus.
  await page.waitForLoadState("networkidle");
  // The label exactly: „Brak sugestii. Wyszukaj członka.” above it holds the same words.
  await shown(page, /^Wyszukaj członka$/).click();
  await expect(page.getByRole("combobox", { name: "Wyszukaj członka" })).toBeFocused();

  // At 1440 px the queue pane lists every unsettled Transfer: those earlier, the skipped one
  // among them, the current one highlighted, and the one after it.
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(queuePane(page)).toBeVisible();
  await expect(queuePane(page).locator('[aria-current="page"]')).toContainText(RUN[1].sender);
  const links = queuePane(page).getByRole("link");
  await expect(links).toHaveCount(before + 2);
  await expect(links.nth(before)).toContainText(RUN[0].sender);
  await expect(links.nth(before + 1)).toContainText(RUN[2].sender);
  await noHorizontalScroll(page);

  // Next: saving opens the Transfer after it, with the notice.
  await settleToLukasz(page);
  await expect(sender(page)).toHaveText(RUN[2].sender);
  await expect(page).toHaveURL(/\/settle\?settled=1$/);
  await expect(shown(page, "Poprzedni przelew został rozliczony.")).toBeVisible();
  await expect(shown(page, `Przelew ${before + 2} z ${before + 2} nierozliczonych`)).toBeVisible();
  await expect(queuePane(page).getByText("To ostatni przelew na liście.")).toBeVisible();

  // Skipped ones remain: saving the last one ends the list with the skipped one counted.
  await settleToLukasz(page);
  await expect(heading(page)).toHaveText("Koniec listy");
  await expect(shown(page, "Poprzedni przelew został rozliczony.")).toBeVisible();
  await expect(
    shown(
      page,
      `Do końca listy nie ma już przelewów do rozliczenia. Nierozliczone wcześniej: ${before + 1}.`,
    ),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Wróć do rejestru" })).toBeVisible();
  await page.getByRole("link", { name: "Zacznij od najstarszego" }).click();
  await expect(shown(page, `Przelew 1 z ${before + 1} nierozliczonych`)).toBeVisible();

  // Clean up, so Łukasz's dues and the counts stay as the other journeys expect them.
  await page.goto("/backoffice/transfers");
  for (const transfer of RUN) {
    await page
      .getByRole("row")
      .filter({ hasText: transfer.sender })
      .getByRole("link", { name: /^Usuń/ })
      .click();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /^Usuń przelew/ }).click();
    await expect(shown(page, "Przelew został usunięty.")).toBeVisible();
  }
  expect(await unsettledCount(page)).toBe(before);
});

test("a Member and a signed-out visitor cannot open the settle queue", async ({ page, signIn }) => {
  await page.goto("/backoffice/transfers/settle");
  await expect(page).toHaveURL(/\/sign-in$/);

  await signIn(DEMO.ewa);
  await page.goto(
    "/backoffice/transfers/settle?after=2026-11-01~0~0195f1a0-0000-7000-8000-000000000001",
  );
  await expect(page).toHaveURL(/\/me$/);
});
