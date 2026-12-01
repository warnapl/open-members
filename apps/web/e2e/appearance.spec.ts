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
