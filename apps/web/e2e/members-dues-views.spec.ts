// Application-layout spec, „Members list: two views, one read model”: „Lista” and „Lata”
// are plain links, the URL is the only view state, and Back restores a bookmarked window.
import { DEMO, expect, test } from "./support/fixtures";

const currentYear = Number(
  new Intl.DateTimeFormat("en", { timeZone: "Europe/Warsaw", year: "numeric" }).format(new Date()),
);
const range = (first: number) => `${first}–${first + 3}`;

test("an Operator switches between both dues views and year windows by URL", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);
  await page.goto("/backoffice/members");
  const views = page.getByRole("navigation", { name: "Widok składek" });
  await expect(views.getByRole("link")).toHaveText(["Lista", "Lata"]);
  await expect(views.getByRole("link", { name: "Lista" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("table", { name: /Członkowie, strona 1/ })).toBeVisible();

  await views.getByRole("link", { name: "Lata" }).click();
  await expect(page).toHaveURL(/\?page=1&view=matrix$/);
  const heading = page.getByRole("heading", { name: /Składki według lat/ });
  await expect(heading).toHaveText(`Składki według lat · ${range(currentYear)}`);
  await expect(page.getByRole("region", { name: "Tabela składek według lat" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Legenda" })).toContainText("Nie dotyczy");

  await page.getByRole("link", { name: "Poprzednie lata" }).click();
  await expect(page).toHaveURL(new RegExp(`view=matrix&year=${currentYear - 4}$`));
  await expect(heading).toHaveText(`Składki według lat · ${range(currentYear - 4)}`);
  await page.goBack();
  await expect(heading).toHaveText(`Składki według lat · ${range(currentYear)}`);

  await views.getByRole("link", { name: "Lista" }).click();
  await expect(page).toHaveURL(/\/backoffice\/members\?page=1$/);
  await expect(page.getByRole("table", { name: /Członkowie, strona 1/ })).toBeVisible();
});

test("an invalid or repeated view parameter falls back without an error", async ({
  page,
  signIn,
}) => {
  await signIn(DEMO.ola);

  await page.goto("/backoffice/members?view=matrix&view=matrix&year=2024");
  await expect(page.getByRole("table", { name: /Członkowie, strona 1/ })).toBeVisible();

  await page.goto("/backoffice/members?view=matrix&year=junk&q=x&export=csv");
  await expect(page.getByRole("heading", { name: /Składki według lat/ })).toHaveText(
    `Składki według lat · ${range(currentYear)}`,
  );
});

test("the matrix scrolls in its own region on a narrow screen, not the page", async ({
  page,
  signIn,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(DEMO.ola);
  await page.goto("/backoffice/members?view=matrix");

  const region = page.getByRole("region", { name: "Tabela składek według lat" });
  await expect(region).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await region.focus();
  await expect(region).toBeFocused();
});

test("a Member is redirected from either view of the list", async ({ page, signIn }) => {
  await signIn(DEMO.ewa);
  for (const query of ["", "?view=matrix&year=2024"]) {
    await page.goto(`/backoffice/members${query}`);
    await expect(page).toHaveURL(/\/me$/);
  }
});
