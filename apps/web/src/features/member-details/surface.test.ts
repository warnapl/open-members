// Static tripwires for the Details surface (member-details spec, Verification plan: AC2,
// AC3, E10). They parse source text and never import it. The real page's read-only content
// and its single shared sign-out form are proven on the built app (manual QA M1).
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

const FEATURE_DIR = "src/features/member-details";
const ROUTE_DIR = "src/app/(member)/me/details";
const PAGE = `${ROUTE_DIR}/page.tsx`;
const QUERIES = `${FEATURE_DIR}/queries.ts`;
// The only directories whose catch-all segment could match `/me/details/<id>`.
const ROUTE_ANCESTORS = ["src/app", "src/app/(member)", "src/app/(member)/me"];

const surfaceFiles = [...sourceFiles(FEATURE_DIR), ...sourceFiles(ROUTE_DIR)];

describe("the Details surface", () => {
  it("finds the files it checks", () => {
    expect(surfaceFiles).toEqual(expect.arrayContaining([PAGE, QUERIES]));
  });

  it("renders no form control, button or editable element in the page (AC2)", () => {
    const { tags, props } = jsxTagsAndProps(PAGE);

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
    expect(importsServerOnlyFirst(QUERIES)).toBe(true);
  });

  it("takes no id from the URL: no params, searchParams or dynamic segment (AC3)", () => {
    const names = identifiers(PAGE);
    expect(names.has("params")).toBe(false);
    expect(names.has("searchParams")).toBe(false);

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
