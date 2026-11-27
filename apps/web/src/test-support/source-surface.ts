// Helpers for the static surface tests of read-only Member panel pages (member-details and
// member card specs). They parse source text with the TypeScript compiler and never import
// the code they check. Test-only: no app code imports this module.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

/** `apps/web`, the root every relative path here starts from. */
export const appRoot = path.resolve(import.meta.dirname, "../..");

export function read(relative: string): string {
  return readFileSync(path.join(appRoot, relative), "utf8");
}

export function parse(relative: string): ts.SourceFile {
  const kind = relative.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(relative, read(relative), ts.ScriptTarget.ESNext, true, kind);
}

/** Every source file under a directory, relative to `apps/web`, with forward slashes. */
export function sourceFiles(relativeDir: string): string[] {
  return readdirSync(path.join(appRoot, relativeDir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.[cm]?[jt]sx?$/.test(entry.name))
    .map((entry) => path.relative(appRoot, path.join(entry.parentPath, entry.name)))
    .map((relative) => relative.split(path.sep).join("/"));
}

export function subdirectories(relativeDir: string, recursive: boolean): string[] {
  return readdirSync(path.join(appRoot, relativeDir), { recursive, withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

export function visit(node: ts.Node, found: (node: ts.Node) => void): void {
  found(node);
  ts.forEachChild(node, (child) => visit(child, found));
}

/** String directives such as "use server" or "use cache", wherever they appear. */
export function directives(source: ts.SourceFile): string[] {
  const result: string[] = [];
  visit(source, (node) => {
    if (ts.isExpressionStatement(node) && ts.isStringLiteral(node.expression)) {
      result.push(node.expression.text);
    }
  });
  return result;
}

/** The JSX tag names and attribute names a file renders. */
export function jsxTagsAndProps(relative: string): { tags: string[]; props: string[] } {
  const tags: string[] = [];
  const props: string[] = [];
  visit(parse(relative), (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      tags.push(node.tagName.getText());
    }
    if (ts.isJsxAttribute(node)) props.push(node.name.getText());
  });
  return { tags, props };
}

/** Every identifier in a file, for checks such as "reads no `params`". */
export function identifiers(relative: string): Set<string> {
  const result = new Set<string>();
  visit(parse(relative), (node) => {
    if (ts.isIdentifier(node)) result.add(node.text);
  });
  return result;
}

/** Whether the file's first statement is the bare `import "server-only"`. */
export function importsServerOnlyFirst(relative: string): boolean {
  const [first] = parse(relative).statements;
  return (
    first !== undefined &&
    ts.isImportDeclaration(first) &&
    first.importClause === undefined &&
    ts.isStringLiteral(first.moduleSpecifier) &&
    first.moduleSpecifier.text === "server-only"
  );
}
