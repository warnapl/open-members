import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The app's own copy names no board (neutral wording spec, D39, Q3): not every Organization has
// one. Every tracked text file under apps/web is scanned for the stem in any form, so a new
// sentence or fixture that names the board fails `npm run check` with its file and line. User
// data, such as a Transfer title from a bank export, is not copy and is never in these files.
// The pattern below does not match its own source, because the stem is split by „[”. Test
// inputs spell the word with Unicode escapes for the same reason.
const PROHIBITED = /zarz[aą]d/iu;

const repoRoot = path.resolve(import.meta.dirname, "../../../..");
const GENERATED_DIRS = new Set(["node_modules", ".next"]);
const BINARY_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".pdf",
  ".zip",
]);

/** `file:line: text` for every line that names the board, after NFC normalization. */
function findBoardWording(files: { path: string; text: string }[]): string[] {
  return files.flatMap((file) =>
    file.text.split(/\r?\n/).flatMap((line, index) => {
      const normalized = line.normalize("NFC");
      return PROHIBITED.test(normalized) ? [`${file.path}:${index + 1}: ${normalized.trim()}`] : [];
    }),
  );
}

/** Tracked text files under apps/web, relative to the repository root. Throws if Git fails. */
function trackedAppFiles(): string[] {
  const output = execFileSync("git", ["ls-files", "-z", "--", "apps/web"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return output
    .split("\0")
    .filter((file) => file !== "")
    .filter((file) => !file.split("/").some((segment) => GENERATED_DIRS.has(segment)))
    .filter((file) => !BINARY_EXTENSIONS.has(path.extname(file).toLowerCase()));
}

describe("findBoardWording", () => {
  it("reports the file and line of the word in Polish, uppercase, ASCII and decomposed forms", () => {
    const text = [
      "Skontaktuj się ze swoją organizacją.",
      "Skontaktuj się z zarz\u0105dem.",
      "PANEL ZARZ\u0104DU",
      "Panel zarz\u0061du",
      "Przelew rozliczy zarza\u0328d.",
    ].join("\n");

    expect(findBoardWording([{ path: "apps/web/src/example.tsx", text }])).toEqual([
      "apps/web/src/example.tsx:2: Skontaktuj się z zarz\u0105dem.",
      "apps/web/src/example.tsx:3: PANEL ZARZ\u0104DU",
      "apps/web/src/example.tsx:4: Panel zarz\u0061du",
      "apps/web/src/example.tsx:5: Przelew rozliczy zarz\u0105d.",
    ]);
  });

  it("reports nothing for neutral copy", () => {
    const text = "Przelew pojawi się tutaj po rozliczeniu.\r\nZaplecze";

    expect(findBoardWording([{ path: "apps/web/src/example.tsx", text }])).toEqual([]);
  });
});

describe("the app's own copy", () => {
  it("names no board in any tracked file under apps/web", () => {
    const files = trackedAppFiles();
    expect(files.length).toBeGreaterThan(0);

    const findings = findBoardWording(
      files
        .filter((file) => existsSync(path.join(repoRoot, file)))
        .map((file) => ({ path: file, text: readFileSync(path.join(repoRoot, file), "utf8") })),
    );

    expect(findings).toEqual([]);
  });
});
