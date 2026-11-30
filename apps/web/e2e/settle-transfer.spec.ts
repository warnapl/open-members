import type { Page } from "@playwright/test";
import { DEMO, expect, test } from "./support/fixtures";
import { chooseMember, memberOption, memberSearch } from "./support/settle";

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
  // The same holds for the settle form's search.
  await page.waitForLoadState("networkidle");
}

/** „Pomiń” and „Przejdź do następnego”: the queue after this Transfer's cursor (#87). */
function afterCursorOf(date: string, transferId: string): RegExp {
  return new RegExp(`^/backoffice/transfers/settle[?]after=${date}~[0-9]+~${transferId}$`);
}

/** The settle form's own status region (the arrival notice is another one). */
const announcement = (page: Page) => page.locator("form p[role=status]");

/** Counts the page's POST requests: a submitted settle form is one (a Server Action call). */
function countPosts(page: Page): () => number {
  let posts = 0;
  page.on("request", (request) => {
    if (request.method() === "POST") posts += 1;
  });
  return () => posts;
}

test("„Zapisz i zamknij” lands on the register, „Pomiń” moves on, and a settled Transfer offers the next one (#87)", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);
  await newTransferToSettle(page, { date: "2026-06-10", amount: "120" });
  const settleUrl = new URL(page.url());
  settleUrl.search = "";
  const transferId = settleUrl.pathname.split("/").at(-2) ?? "";

  // From the add form, „Rozlicz później” returns to the register with the saved mark.
  await expect(page.getByRole("link", { name: "Rozlicz później" })).toHaveAttribute(
    "href",
    `/backoffice/transfers?saved=${transferId}`,
  );
  await expect(page.getByRole("link", { name: "Pomiń" })).toHaveCount(0);
  // Opened from the register, „Pomiń” goes on after this Transfer instead.
  await page.goto(settleUrl.pathname, { waitUntil: "networkidle" });
  await expect(page.getByRole("link", { name: "Rozlicz później" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pomiń" })).toHaveAttribute(
    "href",
    afterCursorOf("2026-06-10", transferId),
  );

  await chooseMember(page, "Michalski Łukasz (#0018)", "michalski");
  const amount = page.getByRole("group", { name: /wiersz 1$/ }).getByLabel("Kwota");
  await amount.fill("120");
  await amount.press("Tab");
  await expect(page.getByText("Przypisano: 120,00 zł z 120,00 zł.")).toBeVisible();
  await page.getByRole("button", { name: "Zapisz i zamknij" }).click();
  await expect(page).toHaveURL(`/backoffice/transfers?settled=${transferId}`);
  await expect(page.getByText("Przelew został rozliczony.")).toBeVisible();

  await page.goto(settleUrl.pathname);
  await expect(page.getByText("Ten przelew jest już rozliczony.")).toBeVisible();
  await expect(page.locator("main form")).toHaveCount(0);
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "Wróć do rejestru" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Przejdź do następnego" })).toHaveAttribute(
    "href",
    afterCursorOf("2026-06-10", transferId),
  );

  // Łukasz's dues stay as the other journeys expect them.
  await page.goto(`/backoffice/transfers/${transferId}/delete`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Usuń przelew i jego przypisania" }).click();
  await expect(page.getByText("Przelew został usunięty.")).toBeVisible();
});

test("settlement keeps invalid input and clears errors only after an edit", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);
  await newTransferToSettle(page, { date: "2026-01-15", amount: "200" });

  // A refused save keeps the rows and the reason, and does not move on (#87).
  const save = page.getByRole("button", { name: "Zapisz i przejdź do następnego" });
  await save.click();
  const emptyError = page.getByText("Dodaj co najmniej jednego członka.");
  await expect(emptyError).toBeVisible();
  const search = memberSearch(page);
  await expect(search).toHaveCSS("color-scheme", "dark");
  await chooseMember(page, "Nowak Ewa (#0001)", "nowak");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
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
  await expect(page).toHaveURL(/\/settle\?from=new$/);
  await expect(destination).toHaveValue("20,001");
  await destination.fill("20");
  await expect(destination).not.toHaveAttribute("aria-invalid", "true");
});

test("settlement offers each Member's oldest unpaid year and swaps a block's Member (#24, #87)", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);
  await newTransferToSettle(page, { date: "2026-03-10", amount: "300" });

  const search = memberSearch(page);
  await expect(page.getByLabel("Wyszukaj członka")).toHaveAttribute(
    "placeholder",
    "Nazwisko lub imię",
  );
  // Members only: Ola, the Operator, has no member profile (operator-without-membership spec).
  await search.fill("Zając Ola");
  await expect(page.getByText("Nie znaleziono członka.")).toBeVisible();
  await chooseMember(page, "Nowak Ewa (#0001)", "nowak");
  await expect(announcement(page)).toHaveText(
    "Dodano: Nowak Ewa (#0001). Proponowany rok 2026: 120,00 zł.",
  );
  await expect(page.getByLabel("Dodaj członka")).toBeVisible();

  // „Zmień członka” opens the block's search; the block keeps its place when its Member changes.
  const ewa = page.getByRole("group", { name: "Nowak Ewa (#0001)", exact: true });
  const kuba = page.getByRole("group", { name: "Wiśniewski Kuba (#0002)", exact: true });
  await expect(ewa.getByLabel("Rok")).toHaveValue("2026");
  await ewa.getByRole("button", { name: /^Zmień członka/ }).click();
  const change = page.getByRole("combobox", { name: "Zmień członka" });
  await expect(change).toBeFocused();
  await expect(change).toHaveAttribute("placeholder", "Wyszukaj innego członka");
  await chooseMember(page, "Wiśniewski Kuba (#0002)", "wisniewski kuba", change);
  await expect(ewa).toHaveCount(0);
  await expect(change).toHaveCount(0);
  await expect(kuba.getByRole("button", { name: /^Zmień członka/ })).toBeFocused();
  // The demo scene (member-sees-history.spec.ts) deletes its Settlement again, so Kuba's
  // oldest unpaid year is 2026 whichever journey ran first (R04).
  await expect(kuba.getByLabel("Rok")).toHaveValue("2026");
  await expect(kuba.getByLabel("Kwota")).toHaveValue("120,00");
  await expect(announcement(page)).toHaveText(
    "Zmieniono członka na: Wiśniewski Kuba (#0002). Proponowany rok 2026: 120,00 zł.",
  );
  await search.fill("nowak");
  await expect(memberOption(page, "Nowak Ewa (#0001)")).toBeEnabled();
  await search.fill("wisniewski");
  await expect(memberOption(page, "Wiśniewski Kuba (#0002) – już dodany")).toBeDisabled();

  // Ewa again, as the second block.
  await chooseMember(page, "Nowak Ewa (#0001)", "nowak");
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

test("the Member search ignores case and diacritics, and Enter never submits (#87)", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);
  await newTransferToSettle(page, { date: "2026-04-10", amount: "300" });
  const posts = countPosts(page);
  const search = memberSearch(page);

  // Search: only the two Wiśniewskis; choosing Kuba adds him with his offer at once.
  await search.fill("wisniewski");
  await expect(page.getByRole("option")).toHaveText([
    "Wiśniewski Kuba (#0002)",
    "Wiśniewski Tomasz (#0008)",
  ]);
  await memberOption(page, "Wiśniewski Kuba (#0002)").click();
  await expect(announcement(page)).toHaveText(
    "Dodano: Wiśniewski Kuba (#0002). Proponowany rok 2026: 120,00 zł.",
  );
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();

  // Diacritics: „lukasz” finds Łukasz.
  await search.fill("lukasz");
  await expect(page.getByRole("option")).toHaveText(["Michalski Łukasz (#0018)"]);

  // No match, then Enter: nothing is added or submitted.
  await search.fill("zzzz");
  await expect(page.getByText("Nie znaleziono członka.")).toBeVisible();
  await search.press("Enter");
  await expect(search).toHaveValue("zzzz");
  // The list stays open, so the rest of the form is hidden from the accessibility tree.
  await expect(page.getByText("Przypisano: 120,00 zł z 300,00 zł.")).toBeVisible();

  // Enter in an amount field commits it as leaving the field does (R09), and does not submit.
  await chooseMember(page, "Nowak Ewa (#0001)", "nowak ewa");
  const ewa = page.getByRole("group", { name: "Nowak Ewa (#0001)", exact: true });
  const amount = ewa.getByRole("group", { name: /wiersz 1$/ }).getByLabel("Kwota");
  await amount.fill("240");
  await amount.press("Enter");
  await expect(amount).toHaveValue("120,00");
  const moved = ewa.getByRole("group", { name: /wiersz 2$/ });
  await expect(moved.getByLabel("Rok")).toHaveValue("2027");
  await expect(moved.getByLabel("Kwota")).toHaveValue("120,00");
  await expect(announcement(page)).toHaveText(
    "Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00 zł.",
  );
  // Leaving the field commits nothing new, so the announcement stays.
  await amount.press("Tab");
  await expect(announcement(page)).toHaveText(
    "Nadwyżkę przeniesiono na kolejne lata: 2027 – 120,00 zł.",
  );
  await expect(page).toHaveURL(/\/settle\?from=new$/);
  await expect(page.getByText(/Przypisz całą kwotę przelewu/)).toHaveCount(0);
  expect(posts()).toBe(0);
});

test("an Operator adds two Members and closes a block's search with the keyboard only (#87)", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);
  await newTransferToSettle(page, { date: "2026-05-10", amount: "240" });
  const posts = countPosts(page);
  const search = memberSearch(page);

  await search.focus();
  await page.keyboard.type("nowak ewa");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const ewa = page.getByRole("group", { name: "Nowak Ewa (#0001)", exact: true });
  await expect(ewa.getByLabel("Kwota")).toHaveValue("120,00");
  await expect(search).toBeFocused();

  await page.keyboard.type("wisniewski kuba");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const kuba = page.getByRole("group", { name: "Wiśniewski Kuba (#0002)", exact: true });
  await expect(kuba.getByLabel("Kwota")).toHaveValue("120,00");
  await expect(page.getByText("Przypisano: 240,00 zł z 240,00 zł.")).toBeVisible();

  // „Zmień członka” opens the block's search; Escape closes it and returns to the button.
  const changeEwa = ewa.getByRole("button", { name: /^Zmień członka/ });
  await changeEwa.focus();
  await page.keyboard.press("Enter");
  const change = page.getByRole("combobox", { name: "Zmień członka" });
  await expect(change).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(change).toHaveCount(0);
  await expect(changeEwa).toBeFocused();
  await expect(ewa.getByLabel("Kwota")).toHaveValue("120,00");

  await expect(page).toHaveURL(/\/settle\?from=new$/);
  expect(posts()).toBe(0);
});
