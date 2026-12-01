// Appearance (appearance-switch spec, #101; application layout spec, #86). Without a saved
// choice the workspaces and the signed-out pages follow the operating system.
import type { Page } from "@playwright/test";
import { DEMO, expect, test } from "./support/fixtures";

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

for (const os of ["light", "dark"] as const) {
  test.describe(`with the OS in ${os} mode and no saved choice`, () => {
    test.use({ colorScheme: os });
    const expected = { scheme: os, dark: os === "dark" };

    test("the Member workspace and /sign-in follow the OS", async ({ page, signIn }) => {
      await page.goto("/sign-in");
      expect(await appearanceOf(page)).toEqual(expected);

      await signIn(DEMO.kuba);
      expect(await appearanceOf(page)).toEqual(expected);
    });
  });
}
