import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The Better Auth HTTP surface is closed (sign-in spec, Q10): sign-up, user update, email
// change and account deletion must not be reachable over HTTP. Sessions are created and
// ended only by the Server Actions in src/features/auth/actions.ts.
const appDir = import.meta.dirname;

/** URL segments of every route directory, with route groups like `(auth)` removed. */
function routeSegments(dir: string, prefix: string[] = []): string[][] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const isGroup = /^\(.*\)$/.test(entry.name);
      const segments = isGroup ? prefix : [...prefix, entry.name];
      return [segments, ...routeSegments(path.join(dir, entry.name), segments)];
    });
}

describe("auth HTTP surface", () => {
  it("has no route under /api/auth", () => {
    const authRoutes = routeSegments(appDir)
      .filter((segments) => segments[0] === "api" && segments[1] === "auth")
      .map((segments) => `/${segments.join("/")}`);

    expect(authRoutes).toEqual([]);
  });

  it("has no catch-all route at the top level that could serve /api/auth", () => {
    const topLevelCatchAll = routeSegments(appDir).filter(
      (segments) => segments.length === 1 && /^\[\[?\.\.\./.test(segments[0] ?? ""),
    );

    expect(topLevelCatchAll).toEqual([]);
  });
});
