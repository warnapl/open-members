// Static tripwires for the Details surface (member-details spec, Verification plan: AC2,
// AC3, E10). They parse source text and never import it. The real page's read-only content
// and its single shared sign-out form are proven on the built app (manual QA M1).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { classifyRouteFile } from "@/server/enforcement";

const appRoot = path.resolve(import.meta.dirname, "../../..");
const FEATURE_DIR = "src/features/member-details";
const ROUTE_DIR = "src/app/(member)/me/details";
const PAGE = `${ROUTE_DIR}/page.tsx`;
const QUERIES = `${FEATURE_DIR}/queries.ts`;
// The only directories whose catch-all segment could match `/me/details/<id>`.
const ROUTE_ANCESTORS = ["src/app", "src/app/(member)", "src/app/(member)/me"];

function read(relative: string): string {
  return readFileSync(path.join(appRoot, relative), "utf8");
}

function parse(relative: string): ts.SourceFile {
  const kind = relative.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(relative, read(relative), ts.ScriptTarget.ESNext, true, kind);
}

/** Every source file under a directory, relative to `apps/web`, with forward slashes. */
function sourceFiles(relativeDir: string): string[] {
  return readdirSync(path.join(appRoot, relativeDir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.[cm]?[jt]sx?$/.test(entry.name))
    .map((entry) => path.relative(appRoot, path.join(entry.parentPath, entry.name)))
    .map((relative) => relative.split(path.sep).join("/"));
}

function subdirectories(relativeDir: string, recursive: boolean): string[] {
  return readdirSync(path.join(appRoot, relativeDir), { recursive, withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

function visit(node: ts.Node, found: (node: ts.Node) => void): void {
  found(node);
  ts.forEachChild(node, (child) => visit(child, found));
}

/** String directives such as "use server" or "use cache", wherever they appear. */
function directives(source: ts.SourceFile): string[] {
  const result: string[] = [];
  visit(source, (node) => {
    if (ts.isExpressionStatement(node) && ts.isStringLiteral(node.expression)) {
      result.push(node.expression.text);
    }
  });
  return result;
}

const surfaceFiles = [...sourceFiles(FEATURE_DIR), ...sourceFiles(ROUTE_DIR)];

describe("the Details surface", () => {
  it("finds the files it checks", () => {
    expect(surfaceFiles).toEqual(expect.arrayContaining([PAGE, QUERIES]));
  });

  it("renders no form control, button or editable element in the page (AC2)", () => {
    const tags: string[] = [];
    const props: string[] = [];
    visit(parse(PAGE), (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        tags.push(node.tagName.getText());
      }
      if (ts.isJsxAttribute(node)) props.push(node.name.getText());
    });

    expect(tags.length).toBeGreaterThan(0);
    expect(tags.filter((tag) => /^(form|input|textarea|select|button)$/i.test(tag))).toEqual([]);
    expect(props.filter((prop) => /^contenteditable$/i.test(prop))).toEqual([]);
  });

  it("has no Server Action and no route handler (AC2, AC3 direct call)", () => {
    expect(existsSync(path.join(appRoot, FEATURE_DIR, "actions.ts"))).toBe(false);
    expect(
      surfaceFiles.filter((file) => /(^|\/)(actions|route)\.[cm]?[jt]sx?$/.test(file)),
    ).toEqual([]);
    const withUseServer = surfaceFiles.filter((file) =>
      directives(parse(file)).includes("use server"),
    );
    expect(withUseServer).toEqual([]);
  });

  it('never caches personal data with "use cache" (E10)', () => {
    const cached = surfaceFiles.filter((file) =>
      directives(parse(file)).some((directive) => directive.startsWith("use cache")),
    );
    expect(cached).toEqual([]);
  });

  it('keeps the query server-only: `import "server-only"` comes first (AC3 direct call)', () => {
    const [first] = parse(QUERIES).statements;

    expect(
      first !== undefined &&
        ts.isImportDeclaration(first) &&
        first.importClause === undefined &&
        ts.isStringLiteral(first.moduleSpecifier) &&
        first.moduleSpecifier.text === "server-only",
    ).toBe(true);
  });

  it("takes no id from the URL: no params, searchParams or dynamic segment (AC3)", () => {
    const identifiers = new Set<string>();
    visit(parse(PAGE), (node) => {
      if (ts.isIdentifier(node)) identifiers.add(node.text);
    });
    expect(identifiers.has("params")).toBe(false);
    expect(identifiers.has("searchParams")).toBe(false);

    expect(subdirectories(ROUTE_DIR, true).filter((name) => name.includes("["))).toEqual([]);
    for (const ancestor of ROUTE_ANCESTORS) {
      const catchAlls = subdirectories(ancestor, false).filter((name) => name.includes("[..."));
      expect(catchAlls, ancestor).toEqual([]);
    }
  });

  it("calls requireMember() in the page (Details requires membership)", () => {
    expect(classifyRouteFile({ path: PAGE, text: read(PAGE) })).toEqual({
      kind: "member page",
      problem: null,
    });
  });
});
