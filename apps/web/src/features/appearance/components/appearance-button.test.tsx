import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppearanceButton } from "./appearance-button";
import { AppearanceSync } from "./appearance-sync";

// The server markup is the same for every choice; CSS picks the icon and value. The press
// itself is `pressAppearance` (appearance.test.ts) and the browser journey is in
// e2e/appearance.spec.ts.
const compact = renderToStaticMarkup(<AppearanceButton accountKey="k1" compact />);
const full = renderToStaticMarkup(<AppearanceButton accountKey="k1" />);
const css = readFileSync(path.join(import.meta.dirname, "../../../app/globals.css"), "utf8");

describe("AppearanceButton", () => {
  it("is a plain button with no state in its attributes", () => {
    for (const html of [compact, full]) {
      expect(html).toMatch(/^<button type="button"/);
      expect(html).not.toMatch(/title=|aria-pressed|aria-live|data-theme/);
    }
  });

  it("holds every icon, hidden from assistive technology", () => {
    for (const html of [compact, full]) {
      expect(html).toContain('<span class="appearance-icons" aria-hidden="true">');
      for (const value of ["light", "dark", "system"]) {
        expect(html).toContain(`data-appearance-icon="${value}"`);
      }
    }
  });

  it("names the compact button „Wygląd: {choice}” through a visually hidden label", () => {
    expect(compact).toContain(" appearance-button size-11 p-0");
    expect(compact).toContain(
      '<span class="sr-only">Wygląd: <span data-appearance-value="light">jasny</span>' +
        '<span data-appearance-value="dark">ciemny</span>' +
        '<span data-appearance-value="system">systemowy</span></span>',
    );
  });

  it("shows „Wygląd” and the choice on the full button", () => {
    expect(full).toContain(
      'Wygląd <span class="text-muted-foreground"><span data-appearance-value="light">Jasny</span>' +
        '<span data-appearance-value="dark">Ciemny</span>' +
        '<span data-appearance-value="system">Systemowy</span></span>',
    );
  });

  it("fills its footer and starts at the left edge, like the panel links", () => {
    const classes = /class="([^"]*)"/.exec(full)![1]!.split(" ");
    expect(classes).toEqual(expect.arrayContaining(["w-full", "justify-start"]));
    expect(classes).not.toContain("justify-center");
    expect(compact).not.toContain("w-full");
  });

  it("is styled so exactly one value and icon show for each choice", () => {
    for (const [selector, value] of [
      [":root:not([data-theme])", "system"],
      ['[data-theme="light"]', "light"],
      ['[data-theme="dark"]', "dark"],
    ]) {
      expect(css).toContain(`${selector} [data-appearance-value="${value}"]`);
      expect(css).toContain(`${selector} [data-appearance-icon="${value}"]`);
    }
    expect(css).toMatch(/\[data-appearance-value\] \{\s*display: none;/);
  });
});

describe("AppearanceSync", () => {
  it("renders the page's one polite live region, empty until a press", () => {
    expect(renderToStaticMarkup(<AppearanceSync accountKey="k1" />)).toBe(
      '<p class="sr-only" aria-live="polite"></p>',
    );
  });
});
