// Appearance (appearance-switch spec, #101; application layout spec, #86). Without a saved
// choice the workspaces and the signed-out pages follow the operating system.
import type { Page } from "@playwright/test";
import { Client } from "pg";
import { e2eEnv } from "./support/env";
import { DEMO, atPath, expect, test } from "./support/fixtures";

/**
 * The page's `color-scheme`, and whether the body's background (the `--background` token)
 * is dark. The build compiles the tokens to other notations, so this reads the computed
 * colour rather than the token text.
 */
async function appearanceOf(page: Page): Promise<{ scheme: string; dark: boolean }> {
  return page.evaluate(() => {
    // Computed colours come back as lab(), rgb() or oklch(); a canvas pixel is always sRGB.
    const context = document.createElement("canvas").getContext("2d")!;
    context.fillStyle = getComputedStyle(document.body).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
    const dark = (red + green + blue) / 3 < 128;
    return { scheme: getComputedStyle(document.documentElement).colorScheme, dark };
  });
}

/** Whether an outline button's `dark:bg-transparent` applies (its light background is a card). */
async function outlineIsTransparent(page: Page): Promise<boolean> {
  const shortcut = page
    .getByRole("region", { name: "Skróty" })
    .getByRole("link", { name: "Dodaj przelew" });
  return shortcut.evaluate((link) => {
    const context = document.createElement("canvas").getContext("2d")!;
    context.fillStyle = getComputedStyle(link).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return context.getImageData(0, 0, 1, 1).data[3] === 0;
  });
}

// The six OS × choice combinations of the spec's Q3 table. The choice is the attribute on
// <html>; the tokens and the `dark:` utilities must both follow it.
for (const os of ["light", "dark"] as const) {
  test.describe(`with the OS in ${os} mode`, () => {
    test.use({ colorScheme: os });

    test("tokens, color-scheme and dark: utilities follow data-theme", async ({ page, signIn }) => {
      await signIn(DEMO.ola);
      // Ola chose nothing; her sync would otherwise clear an attribute set before it runs.
      await accountKey(page);
      for (const choice of [null, "light", "dark"] as const) {
        await page.evaluate((value) => {
          if (value) document.documentElement.setAttribute("data-theme", value);
          else document.documentElement.removeAttribute("data-theme");
        }, choice);
        const dark = choice ? choice === "dark" : os === "dark";
        const context = `OS ${os}, choice ${choice ?? "none"}`;
        expect(await appearanceOf(page), context).toEqual({
          scheme: dark ? "dark" : "light",
          dark,
        });
        // The button animates its colours (transition-colors), so wait for the end state.
        await expect.poll(() => outlineIsTransparent(page), { message: context }).toBe(dark);
      }
    });
  });
}

type ThemeChange = { value: string | null; readyState: DocumentReadyState };

/** Records every change of `data-theme` on <html> from the start of each document. */
async function recordThemeChanges(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const changes: ThemeChange[] = [];
    Object.assign(window, { themeChanges: changes });
    // <html> may not exist yet when an init script runs, so observe the whole document.
    new MutationObserver(() =>
      changes.push({
        value: document.documentElement.getAttribute("data-theme"),
        readyState: document.readyState,
      }),
    ).observe(document, { attributes: true, attributeFilter: ["data-theme"], subtree: true });
  });
}

function themeChanges(page: Page): Promise<ThemeChange[]> {
  return page.evaluate(() => (window as unknown as { themeChanges: ThemeChange[] }).themeChanges);
}

/**
 * The signed-in account's storage key, once its workspace's `AppearanceSync` has run. The
 * panel chrome streams in after the page, so the sync is waited for, not assumed.
 */
async function accountKey(page: Page): Promise<string> {
  const read = () => page.evaluate(() => localStorage.getItem("om-appearance:last"));
  await expect.poll(read).toMatch(/^[0-9a-f]{16}$/);
  return (await read())!;
}

async function saveChoice(page: Page, value: "light" | "dark"): Promise<string> {
  const key = await accountKey(page);
  await page.evaluate(([k, v]) => localStorage.setItem(`om-appearance:${k}`, v!), [key, value]);
  return key;
}

test.describe("a saved choice with the OS in light mode", () => {
  test.use({ colorScheme: "light" });

  test("applies from the first paint on a full load of /me", async ({ page, signIn }) => {
    await signIn(DEMO.kuba);
    await saveChoice(page, "dark");

    await recordThemeChanges(page);
    await page.reload();

    await expect(page.getByRole("region", { name: "Karta członkowska" })).toBeVisible();
    const changes = await themeChanges(page);
    // The head script sets it while the HTML is still parsing, before the first paint and
    // before hydration; nothing clears it afterwards.
    expect(changes[0]).toEqual({ value: "dark", readyState: "loading" });
    expect(changes.every((change) => change.value === "dark")).toBe(true);
    expect(await appearanceOf(page)).toEqual({ scheme: "dark", dark: true });
  });

  test("/sign-in follows the OS, also when an expired session redirects from /me", async ({
    page,
    signIn,
  }) => {
    await signIn(DEMO.kuba);
    await saveChoice(page, "dark");
    await page.context().clearCookies();

    await page.goto("/me");
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.locator("html")).not.toHaveAttribute("data-theme");
    expect(await appearanceOf(page)).toEqual({ scheme: "light", dark: false });

    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { level: 1, name: "Zaloguj się" })).toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute("data-theme");
    expect(await appearanceOf(page)).toEqual({ scheme: "light", dark: false });
  });
});

for (const os of ["light", "dark"] as const) {
  test.describe(`with the OS in ${os} mode and no saved choice`, () => {
    test.use({ colorScheme: os });
    const expected = { scheme: os, dark: os === "dark" };

    test("the Member workspace and /sign-in follow the OS at 360 and 1440 px", async ({
      page,
      signIn,
    }) => {
      await page.goto("/sign-in");
      expect(await appearanceOf(page)).toEqual(expected);

      await signIn(DEMO.kuba);
      for (const width of [360, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await appearanceOf(page), `${width} px`).toEqual(expected);
        await expect(page.getByRole("button", { name: "Wygląd: systemowy" })).toBeVisible();
      }
    });
  });
}

/** Runs `journey` with Ola also holding the demo club's accountless Member #3 (dual role). */
async function asDualRole(journey: () => Promise<void>): Promise<void> {
  const database = new Client({ connectionString: e2eEnv("databaseUrl") });
  await database.connect();
  try {
    const { rows } = await database.query<{ id: string }>(
      `UPDATE member_profiles p SET user_id = u.id
         FROM users u JOIN organization_roles r ON r.user_id = u.id
        WHERE u.email = $1 AND r.role = 'operator' AND r.organization_id = p.organization_id
          AND p.membership_number = 3 AND p.user_id IS NULL
        RETURNING p.id`,
      [DEMO.ola],
    );
    expect(rows).toHaveLength(1);
    try {
      await journey();
    } finally {
      await database.query("UPDATE member_profiles SET user_id = NULL WHERE id = $1", [
        rows[0]!.id,
      ]);
    }
  } finally {
    await database.end();
  }
}

test("a dual-role Member's header keeps brand, Zaplecze, Wygląd and sign-out on one row", async ({
  page,
  signIn,
}, testInfo) => {
  await asDualRole(async () => {
    await signIn(DEMO.ola);
    await page.goto("/me");
    await expect(page).toHaveURL(atPath("/me"));
    const header = page.getByRole("banner");
    const parts = [
      header.getByText("Open Members"),
      header.getByRole("link", { name: "Zaplecze", exact: true }),
      header.getByRole("button", { name: /^Wygląd: / }),
      header.getByRole("button", { name: "Wyloguj" }),
    ];
    for (const width of [360, 390, 420]) {
      await page.setViewportSize({ width, height: 800 });
      const boxes = await Promise.all(parts.map((part) => part.boundingBox()));
      const centres = boxes.map((box) => box!.y + box!.height / 2);
      for (const centre of centres) {
        expect(Math.abs(centre - centres[0]!), `${width} px`).toBeLessThan(8);
      }
      for (const box of boxes)
        expect(box!.x + box!.width, `${width} px`).toBeLessThanOrEqual(width);
      await page.screenshot({ path: testInfo.outputPath(`member-header-${width}.png`) });
    }
  });
});

const wyglad = (page: Page) => page.getByRole("banner").getByRole("button", { name: /^Wygląd: / });
const announcement = (page: Page) => page.getByRole("banner").locator("[aria-live=polite]");

async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Wyloguj" }).click();
  await expect(page).toHaveURL(atPath("/sign-in"));
}

test.describe("Appearance choice per account", () => {
  test("choose and keep: Jasny, then Ciemny, kept from the first paint after a reload", async ({
    page,
    signIn,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await signIn(DEMO.kuba);
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: systemowy");

    await wyglad(page).click();
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: jasny");
    await expect(announcement(page)).toHaveText("Wygląd: jasny");
    expect(await appearanceOf(page)).toEqual({ scheme: "light", dark: false });

    await wyglad(page).click();
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: ciemny");
    await expect(announcement(page)).toHaveText("Wygląd: ciemny");
    expect(await appearanceOf(page)).toEqual({ scheme: "dark", dark: true });

    await recordThemeChanges(page);
    await page.reload();
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: ciemny");
    expect((await themeChanges(page))[0]).toEqual({ value: "dark", readyState: "loading" });
    expect(await appearanceOf(page)).toEqual({ scheme: "dark", dark: true });
  });

  test("back to the device: Systemowy follows the OS as it changes", async ({ page, signIn }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await signIn(DEMO.kuba);
    await saveChoice(page, "dark");
    await page.reload();
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: ciemny");

    await wyglad(page).click();
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: systemowy");
    await expect(announcement(page)).toHaveText("Wygląd: systemowy");
    await expect(page.locator("html")).not.toHaveAttribute("data-theme");
    expect(await appearanceOf(page)).toEqual({ scheme: "dark", dark: true });

    await page.emulateMedia({ colorScheme: "light" });
    expect(await appearanceOf(page)).toEqual({ scheme: "light", dark: false });

    // Systemowy forgets the choice: a reload still follows the OS.
    await page.reload();
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: systemowy");
    expect(await appearanceOf(page)).toEqual({ scheme: "light", dark: false });
  });

  test("two accounts on one browser keep their own choice", async ({ page, signIn }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await signIn(DEMO.kuba);
    await wyglad(page).click();
    await wyglad(page).click();
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: ciemny");

    await signOut(page);
    await expect(page.locator("html")).not.toHaveAttribute("data-theme");
    expect(await appearanceOf(page)).toEqual({ scheme: "light", dark: false });

    await signIn(DEMO.ewa);
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: systemowy");
    expect(await appearanceOf(page)).toEqual({ scheme: "light", dark: false });
    // A full load as Ewa, after Kuba was the last account here, settles on Ewa's choice.
    await page.reload();
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: systemowy");
    await expect(page.locator("html")).not.toHaveAttribute("data-theme");

    await signOut(page);
    await signIn(DEMO.kuba);
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: ciemny");
    expect(await appearanceOf(page)).toEqual({ scheme: "dark", dark: true });
  });

  test("keyboard: Enter and Space each move one step, announced, without turning icons", async ({
    page,
    signIn,
  }) => {
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await signIn(DEMO.kuba);
    await wyglad(page).focus();

    await page.keyboard.press("Enter");
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: jasny");
    await expect(announcement(page)).toHaveText("Wygląd: jasny");

    await page.keyboard.press("Space");
    await expect(wyglad(page)).toHaveAccessibleName("Wygląd: ciemny");
    await expect(announcement(page)).toHaveText("Wygląd: ciemny");
    await expect(wyglad(page)).toBeFocused();

    const transforms = await wyglad(page)
      .locator("[data-appearance-icon]")
      .evaluateAll((icons) => icons.map((icon) => getComputedStyle(icon).transform));
    expect(transforms).toEqual(["none", "none", "none"]);
  });

  test("another tab's change applies through the storage event", async ({ page, signIn }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await signIn(DEMO.kuba);
    await accountKey(page);
    const other = await page.context().newPage();
    await other.emulateMedia({ colorScheme: "light" });
    await other.goto("/me");
    await accountKey(other);

    await wyglad(page).click();
    await wyglad(page).click();
    await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(wyglad(other)).toHaveAccessibleName("Wygląd: ciemny");
    await other.close();
  });

  test("footer actions fill the sidebar and drawer like the panel links, with a pointer", async ({
    page,
    signIn,
  }, testInfo) => {
    await signIn(DEMO.ola);
    /** Left edge, width and icon position of each footer action against a panel link. */
    const alignment = async (scope: ReturnType<Page["getByRole"]>) => {
      const link = scope.getByRole("link", { name: "Zaplecze", exact: true });
      const actions = [
        scope.getByRole("button", { name: /^Wygląd/ }),
        scope.getByRole("button", { name: "Wyloguj" }),
      ];
      const box = async (locator: typeof link) => (await locator.boundingBox())!;
      // The appearance button stacks three icons, two of them scaled down; measure their box.
      const icon = async (locator: typeof link) =>
        (await locator.locator(".appearance-icons, svg").first().boundingBox())!;
      const reference = { row: await box(link), icon: await icon(link) };
      for (const action of actions) {
        const row = await box(action);
        expect(Math.abs(row.x - reference.row.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(row.width - reference.row.width)).toBeLessThanOrEqual(1);
        expect(Math.abs((await icon(action)).x - reference.icon.x)).toBeLessThanOrEqual(1);
        expect(await action.evaluate((element) => getComputedStyle(element).cursor)).toBe(
          "pointer",
        );
      }
    };

    await alignment(page.getByRole("complementary"));
    await page.screenshot({ path: testInfo.outputPath("sidebar-footer-1440.png") });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Otwórz menu" }).click();
    await alignment(page.getByRole("dialog", { name: "Menu Zaplecza" }));
    await page.screenshot({ path: testInfo.outputPath("drawer-footer-390.png") });
  });

  test("the Operator's sidebar and drawer buttons agree", async ({ page, signIn }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await signIn(DEMO.ola);
    const sidebar = page.getByRole("complementary").getByRole("button", { name: /^Wygląd/ });
    await expect(sidebar).toHaveAccessibleName("Wygląd Systemowy");
    await sidebar.click();
    await expect(sidebar).toHaveAccessibleName("Wygląd Jasny");
    await expect(page.locator("[aria-live=polite]").filter({ hasText: "Wygląd" })).toHaveText(
      "Wygląd: jasny",
    );

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Otwórz menu" }).click();
    const drawerButton = page
      .getByRole("dialog", { name: "Menu Zaplecza" })
      .getByRole("button", { name: /^Wygląd/ });
    await expect(drawerButton).toHaveAccessibleName("Wygląd Jasny");
    await drawerButton.click();
    await expect(drawerButton).toHaveAccessibleName("Wygląd Ciemny");
    expect(await appearanceOf(page)).toEqual({ scheme: "dark", dark: true });
  });

  test("/no-membership follows the OS after an account with Ciemny loses its role", async ({
    page,
    signIn,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await signIn(DEMO.ewa);
    await saveChoice(page, "dark");
    const database = new Client({ connectionString: e2eEnv("databaseUrl") });
    await database.connect();
    try {
      const { rows } = await database.query<{ id: string; user_id: string }>(
        `UPDATE member_profiles p SET user_id = NULL FROM users u
          WHERE p.user_id = u.id AND u.email = $1
          RETURNING p.id, u.id AS user_id`,
        [DEMO.ewa],
      );
      expect(rows).toHaveLength(1);
      try {
        // A full load: the head script applies Ewa's Ciemny, then the guard redirects.
        await page.goto("/me");
        await expect(page).toHaveURL(atPath("/no-membership"));
        await expect(page.locator("html")).not.toHaveAttribute("data-theme");
        expect(await appearanceOf(page)).toEqual({ scheme: "light", dark: false });
      } finally {
        await database.query("UPDATE member_profiles SET user_id = $2 WHERE id = $1", [
          rows[0]!.id,
          rows[0]!.user_id,
        ]);
      }
    } finally {
      await database.end();
    }
  });
});
