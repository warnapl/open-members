// Static tripwires for the members list's surface (members-list spec, section 5: "Surface
// test"; Delta, "Only Operators see the members list"). They parse source text and never
// import it. The rendered list is proven by members-list.test.tsx and manual QA M1–M3.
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

const FEATURE_DIR = "src/features/members";
const DUES_DIR = "src/features/dues";
const ROUTE_DIR = "src/app/(operator)/backoffice/members";
const PAGE = `${ROUTE_DIR}/page.tsx`;
const QUERIES = `${FEATURE_DIR}/queries.ts`;
const DUES_QUERIES = `${DUES_DIR}/queries.ts`;
const PAGE_PARAMS = `${FEATURE_DIR}/page-params.ts`;
const COMPONENT = `${FEATURE_DIR}/components/members-list.tsx`;
const MATRIX = `${FEATURE_DIR}/components/dues-matrix.tsx`;

const notTest = (file: string) => !/\.test\.tsx?$/.test(file);
const featureFiles = [...sourceFiles(FEATURE_DIR), ...sourceFiles(DUES_DIR)].filter(notTest);
const surfaceFiles = [...featureFiles, ...sourceFiles(ROUTE_DIR)];

const FORM_CONTROL = /^(form|input|textarea|select|button|Button|Input|NativeSelect)$/;

describe("the members list's surface", () => {
  it("finds the files it checks", () => {
    expect(surfaceFiles).toEqual(
      expect.arrayContaining([PAGE, QUERIES, DUES_QUERIES, PAGE_PARAMS, COMPONENT, MATRIX]),
    );
  });

  it.each([PAGE, COMPONENT, MATRIX])(
    "renders no form control or editable element in %s (N02)",
    (file) => {
      const { tags, props } = jsxTagsAndProps(file);

      expect(tags.length).toBeGreaterThan(0);
      expect(tags.filter((tag) => FORM_CONTROL.test(tag))).toEqual([]);
      expect(props.filter((prop) => /^contenteditable$/i.test(prop))).toEqual([]);
    },
  );

  it("links only to the list itself: views, year windows and pages, never from the page", () => {
    expect(jsxTagsAndProps(PAGE).tags.filter((tag) => /^(a|Link)$/.test(tag))).toEqual([]);
    const hrefs: string[] = [];
    for (const file of [COMPONENT, MATRIX]) {
      expect(jsxTagsAndProps(file).tags.filter((tag) => tag === "a")).toEqual([]);
      visit(parse(file), (node) => {
        if (ts.isJsxAttribute(node) && node.name.getText() === "href" && node.initializer) {
          hrefs.push(node.initializer.getText());
        }
      });
    }
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.filter((href) => !href.startsWith("{membersPageHref("))).toEqual([]);
  });

  it("has no Server Action and no route handler: the list only reads", () => {
    expect(existsSync(path.join(appRoot, FEATURE_DIR, "actions.ts"))).toBe(false);
    const handlers = surfaceFiles.filter((file) =>
      /(^|\/)(actions|route)\.[cm]?[jt]sx?$/.test(file),
    );
    expect(handlers).toEqual([]);
    expect(surfaceFiles.filter((file) => directives(parse(file)).includes("use server"))).toEqual(
      [],
    );
  });

  it('never caches with "use cache": a Settlement shows on the next load (E1)', () => {
    const cached = surfaceFiles.filter((file) =>
      directives(parse(file)).some((directive) => directive.startsWith("use cache")),
    );
    expect(cached).toEqual([]);
  });

  it.each([QUERIES, DUES_QUERIES])('keeps %s server-only: `import "server-only"` first', (file) => {
    expect(importsServerOnlyFirst(file)).toBe(true);
  });

  it("reads only `page`, `view` and `year` from the URL: no params and no dynamic segment", () => {
    expect(identifiers(PAGE).has("params")).toBe(false);
    expect(subdirectories(ROUTE_DIR, true).filter((name) => name.includes("["))).toEqual([]);

    const read: string[] = [];
    visit(parse(PAGE_PARAMS), (node) => {
      if (
        (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
        node.expression.getText() === "params"
      ) {
        read.push(ts.isPropertyAccessExpression(node) ? node.name.text : "[computed]");
      }
    });
    expect(read.sort()).toEqual(["page", "view", "year"]);
  });

  it("calls requirePermission() in the page", () => {
    expect(classifyRouteFile({ path: PAGE, text: read(PAGE) })).toEqual({
      kind: "operator page",
      problem: null,
    });
  });
});
