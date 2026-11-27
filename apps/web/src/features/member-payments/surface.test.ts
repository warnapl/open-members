// Static tripwires for the history's surface (transfer history spec, Surface test; Delta,
// "Transfer history never returns another Member's data" and "only the Member's own part").
// They parse source text and never import it. The rendered page is proven by the E2E journey
// and manual QA M3.
import { existsSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { classifyRouteFile } from "@/server/enforcement";
import {
  appRoot,
  directives,
  identifiers,
  importsServerOnlyFirst,
  jsxTagsAndProps,
  parse,
  read,
  sourceFiles,
  subdirectories,
  visit,
} from "@/test-support/source-surface";

const FEATURE_DIR = "src/features/member-payments";
const ROUTE_DIR = "src/app/(member)/me/payments";
const PAGE = `${ROUTE_DIR}/page.tsx`;
const QUERIES = `${FEATURE_DIR}/queries.ts`;
const COMPONENT = `${FEATURE_DIR}/components/payment-history.tsx`;
// The only directories whose catch-all segment could match `/me/payments/<id>`.
const ROUTE_ANCESTORS = ["src/app", "src/app/(member)", "src/app/(member)/me"];

const featureFiles = sourceFiles(FEATURE_DIR).filter((file) => !/\.test\.tsx?$/.test(file));
const surfaceFiles = [...featureFiles, ...sourceFiles(ROUTE_DIR)];

function propertyName(node: ts.PropertyAssignment): string {
  return node.name.getText();
}

/** The property names of every `transfer: { select: { … } }` in the query. */
function transferSelects(): string[][] {
  const selects: string[][] = [];
  visit(parse(QUERIES), (node) => {
    if (
      ts.isPropertyAssignment(node) &&
      propertyName(node) === "transfer" &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      for (const inner of node.initializer.properties) {
        if (
          ts.isPropertyAssignment(inner) &&
          propertyName(inner) === "select" &&
          ts.isObjectLiteralExpression(inner.initializer)
        ) {
          selects.push(
            inner.initializer.properties.map((property) => property.name?.getText() ?? ""),
          );
        }
      }
    }
  });
  return selects;
}

/** The Prisma models the query reads through its transaction client: `tx.<model>.…`. */
function modelsRead(): string[] {
  const models = new Set<string>();
  visit(parse(QUERIES), (node) => {
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      (node.expression.text === "tx" || node.expression.text === "db")
    ) {
      models.add(node.name.text);
    }
  });
  return [...models].sort();
}

describe("the history's surface", () => {
  it("finds the files it checks", () => {
    expect(surfaceFiles).toEqual(expect.arrayContaining([PAGE, QUERIES, COMPONENT]));
  });

  it.each([PAGE, COMPONENT])(
    "renders no form control, button, link or editable element in %s",
    (file) => {
      const { tags, props } = jsxTagsAndProps(file);

      expect(tags.length).toBeGreaterThan(0);
      expect(
        tags.filter((tag) => /^(form|input|textarea|select|button|a|Link|Button|Input)$/.test(tag)),
      ).toEqual([]);
      expect(props.filter((prop) => /^contenteditable$/i.test(prop))).toEqual([]);
    },
  );

  it("has no Server Action and no route handler (Direct call)", () => {
    expect(existsSync(path.join(appRoot, FEATURE_DIR, "actions.ts"))).toBe(false);
    expect(
      surfaceFiles.filter((file) => /(^|\/)(actions|route)\.[cm]?[jt]sx?$/.test(file)),
    ).toEqual([]);
    const withUseServer = surfaceFiles.filter((file) =>
      directives(parse(file)).includes("use server"),
    );
    expect(withUseServer).toEqual([]);
  });

  it('never caches personal data with "use cache"', () => {
    const cached = surfaceFiles.filter((file) =>
      directives(parse(file)).some((directive) => directive.startsWith("use cache")),
    );
    expect(cached).toEqual([]);
  });

  it('keeps the query server-only: `import "server-only"` comes first', () => {
    expect(importsServerOnlyFirst(QUERIES)).toBe(true);
  });

  it("reads a Transfer's id, date and entry time only, never its amount, Sender or title (Q2)", () => {
    expect(transferSelects()).toEqual([["id", "transferDate", "createdAt"]]);
    expect(modelsRead()).toEqual(["$transaction", "allocation", "memberProfile"]);
    const names = identifiers(QUERIES);
    expect(names.has("sender")).toBe(false);
    expect(names.has("title")).toBe(false);
  });

  it("takes no id from the URL: no params, searchParams or dynamic segment (E8)", () => {
    const names = identifiers(PAGE);
    expect(names.has("params")).toBe(false);
    expect(names.has("searchParams")).toBe(false);

    expect(subdirectories(ROUTE_DIR, true).filter((name) => name.includes("["))).toEqual([]);
    for (const ancestor of ROUTE_ANCESTORS) {
      const catchAlls = subdirectories(ancestor, false).filter((name) => name.includes("[..."));
      expect(catchAlls, ancestor).toEqual([]);
    }
  });

  it("calls requireMember() in the page", () => {
    expect(classifyRouteFile({ path: PAGE, text: read(PAGE) })).toEqual({
      kind: "member page",
      problem: null,
    });
  });
});
