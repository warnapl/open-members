// Static tripwires for the card's surface (member card spec, PR 2: "Surface test"; Delta,
// "The card never shows another Member's data"). They parse source text and never import it.
// The rendered page is proven by the E2E journey and manual QA M3.
import { existsSync } from "node:fs";
import path from "node:path";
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
} from "@/test-support/source-surface";

const FEATURE_DIR = "src/features/member-card";
const ROUTE_DIR = "src/app/(member)/me";
const PAGE = `${ROUTE_DIR}/page.tsx`;
const QUERIES = `${FEATURE_DIR}/queries.ts`;
const COMPONENT = `${FEATURE_DIR}/components/member-card.tsx`;
// The only directories whose catch-all segment could match `/me/<id>`.
const ROUTE_ANCESTORS = ["src/app", "src/app/(member)", ROUTE_DIR];

const featureFiles = sourceFiles(FEATURE_DIR).filter((file) => !/\.test\.tsx?$/.test(file));
const surfaceFiles = [...featureFiles, PAGE];

describe("the card's surface", () => {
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
    const routeHandlers = [...featureFiles, ...sourceFiles(ROUTE_DIR)].filter((file) =>
      /(^|\/)(actions|route)\.[cm]?[jt]sx?$/.test(file),
    );
    expect(routeHandlers).toEqual([]);
    const withUseServer = surfaceFiles.filter((file) =>
      directives(parse(file)).includes("use server"),
    );
    expect(withUseServer).toEqual([]);
  });

  it('never caches personal data with "use cache" (E4)', () => {
    const cached = surfaceFiles.filter((file) =>
      directives(parse(file)).some((directive) => directive.startsWith("use cache")),
    );
    expect(cached).toEqual([]);
  });

  it('keeps the query server-only: `import "server-only"` comes first', () => {
    expect(importsServerOnlyFirst(QUERIES)).toBe(true);
  });

  it("takes no id from the URL: no params, searchParams or dynamic segment (E7)", () => {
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
