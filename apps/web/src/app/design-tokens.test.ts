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

describe("design tokens in globals.css", () => {
  const light = declaredTokens(":root {");
  const dark = declaredTokens("@media (prefers-color-scheme: dark) {");
  const theme = declaredTokens("@theme inline {");

  it("gives every colour a dark value", () => {
    const lightColours = [...light].filter((token) => token !== "--radius");
    expect([...dark].sort()).toEqual(lightColours.sort());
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
