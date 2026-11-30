import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const srcDir = path.join(import.meta.dirname, "..");
const css = readFileSync(path.join(import.meta.dirname, "globals.css"), "utf8");

/** Custom properties declared directly inside the first block that follows `marker`. */
function declaredTokens(marker: string): Set<string> {
  const start = css.indexOf(marker);
  if (start === -1) throw new Error(`"${marker}" not found in globals.css`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  const block = css.slice(open + 1, close);
  return new Set([...block.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]!));
}

/** The `oklch(l c h)` value of `token` in the first block that follows `marker`. */
function tokenColour(marker: string, token: string): [number, number, number] {
  const block = css.slice(css.indexOf(marker));
  const match = new RegExp(`${token}:\\s*oklch\\(([\\d.]+) ([\\d.]+) ([\\d.]+)\\)`).exec(block);
  if (!match) throw new Error(`${token} after "${marker}" is not an opaque oklch() colour`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** WCAG 2 relative luminance of an oklch colour, via OKLab and linear sRGB (clamped to gamut). */
function luminance([lightness, chroma, hue]: [number, number, number]): number {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  const red = clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const green = clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const blue = clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(
  foreground: [number, number, number],
  background: [number, number, number],
): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((x, y) => y - x);
  return (lighter! + 0.05) / (darker! + 0.05);
}

describe("design tokens in globals.css", () => {
  const light = declaredTokens(":root {");
  const dark = declaredTokens("@media (prefers-color-scheme: dark) {");
  const theme = declaredTokens("@theme inline {");

  it("gives every colour a dark value", () => {
    const lightColours = [...light].filter((token) => token !== "--radius");
    expect([...dark].sort()).toEqual(lightColours.sort());
  });

  it("sets the colour scheme with the theme, so native controls such as a select's list match it", () => {
    const declaration = (marker: string) => {
      const open = css.indexOf("{", css.indexOf(marker));
      return /color-scheme:\s*(\w+)\s*;/.exec(css.slice(open, css.indexOf("}", open)))?.[1];
    };
    expect(declaration(":root {")).toBe("light");
    expect(declaration("@media (prefers-color-scheme: dark) {")).toBe("dark");
  });

  it("backs every Tailwind colour with a token defined for light mode", () => {
    const colours = [...theme].filter((token) => token.startsWith("--color-"));
    expect(colours.length).toBeGreaterThan(0);
    for (const colour of colours) {
      expect(light, `${colour} has no value`).toContain(colour.replace("--color-", "--"));
    }
  });

  it("includes the status colours", () => {
    for (const status of ["--success", "--attention", "--destructive", "--muted-foreground"]) {
      expect(light).toContain(status);
    }
  });

  it.each([
    ["light", ":root {"],
    ["dark", "@media (prefers-color-scheme: dark) {"],
  ])("keeps status and primary text readable in %s mode", (_mode, marker) => {
    const primary = tokenColour(marker, "--primary");
    // --primary is also text: the button "link" variant uses text-primary.
    const textColours = ["--success", "--attention", "--destructive", "--muted-foreground"];
    for (const surface of ["--background", "--card", "--rail", "--muted"]) {
      const background = tokenColour(marker, surface);
      for (const token of [...textColours, "--primary", "--foreground"]) {
        expect(
          contrastRatio(tokenColour(marker, token), background),
          token + " on " + surface,
        ).toBeGreaterThanOrEqual(4.5);
      }
      for (const token of ["--ring", "--input"]) {
        expect(
          contrastRatio(tokenColour(marker, token), background),
          token + " on " + surface,
        ).toBeGreaterThanOrEqual(3);
      }
    }
    expect(
      contrastRatio(tokenColour(marker, "--accent-foreground"), tokenColour(marker, "--accent")),
    ).toBeGreaterThanOrEqual(4.5);
    const buttonText = contrastRatio(tokenColour(marker, "--primary-foreground"), primary);
    expect(buttonText, "--primary-foreground on --primary").toBeGreaterThanOrEqual(4.5);
  });

  it("uses the Geist font loaded in the root layout", () => {
    expect(css).toMatch(/--font-sans:\s*var\(--font-geist-sans\)/);
    expect(css).not.toMatch(/font-family:\s*Arial/);
  });
});

/** Every `.tsx` file under `src`, test files included. */
function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "generated" ? [] : tsxFiles(full);
    return entry.name.endsWith(".tsx") ? [full] : [];
  });
}

// Colours come from tokens (bg-primary, text-success), never from literal values in components.
const rawColour = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/i;
const comments = /\/\*[\s\S]*?\*\/|\/\/.*$/gm;

describe("components", () => {
  it.each(tsxFiles(srcDir).map((file) => [path.relative(srcDir, file), file]))(
    "%s uses no raw colour values",
    (_name, file) => {
      const code = readFileSync(file, "utf8").replace(comments, "");
      expect(code).not.toMatch(rawColour);
    },
  );
});
