import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The Operator panel is „Zaplecze” at /backoffice, and /operator is gone without a redirect
// (backoffice spec, D38, D45). A page added under a new `(operator)/operator/` folder by habit
// would bring the old URL back, so the route tree is checked here.
const appDir = import.meta.dirname;

function directories(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

/** URL segments of every route directory, with route groups like `(operator)` removed. */
function routeSegments(dir: string, prefix: string[] = []): string[][] {
  return directories(dir).flatMap((name) => {
    const segments = /^\(.*\)$/.test(name) ? prefix : [...prefix, name];
    return [segments, ...routeSegments(path.join(dir, name), segments)];
  });
}

describe("Operator panel routes", () => {
  it("has backoffice as the (operator) group's only top-level segment", () => {
    expect(directories(path.join(appDir, "(operator)"))).toEqual(["backoffice"]);
  });

  it("serves no route whose first URL segment is operator", () => {
    const operatorRoutes = routeSegments(appDir)
      .filter((segments) => segments[0] === "operator")
      .map((segments) => `/${segments.join("/")}`);

    expect(operatorRoutes).toEqual([]);
  });

  it("serves the settle queue beside each Transfer's settle screen (#87)", () => {
    const routes = routeSegments(appDir).map((segments) => `/${segments.join("/")}`);

    expect(routes).toEqual(
      expect.arrayContaining([
        "/backoffice/transfers/settle",
        "/backoffice/transfers/settle/done",
        "/backoffice/transfers/[transferId]/settle",
      ]),
    );
  });
});
