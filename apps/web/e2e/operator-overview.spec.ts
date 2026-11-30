import { atPath, DEMO, expect, test } from "./support/fixtures";

test("the Operator overview opens the register and each shortcut directly", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);
  const main = page.getByRole("main");
  for (const [label, destination] of [
    ["Przejdź do przelewów", "/backoffice/transfers"],
    ["Członkowie", "/backoffice/members"],
    ["Dodaj przelew", "/backoffice/transfers/new"],
    ["Importuj z pliku CSV", "/backoffice/transfers/import"],
  ] as const) {
    await main.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(atPath(destination));
    await page.goBack();
    await expect(page).toHaveURL(atPath("/backoffice"));
  }
});
