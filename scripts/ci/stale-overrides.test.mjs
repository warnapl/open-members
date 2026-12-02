import assert from "node:assert/strict";
import { test } from "node:test";

import { minVersion, overrideRules, staleOverrides } from "./stale-overrides.mjs";

/** The repository's overrides at the time of writing (ADR-0001, Security overrides). */
const OVERRIDES = {
  effect: "3.22.5",
  miniflare: { ws: "8.23.1" },
  "@node-minify/terser": { terser: "5.51.4" },
};

/** A lockfile's `packages` in which every parent still pins the vulnerable version. */
const PINNED = {
  "": { name: "open-members", dependencies: { vitest: "5.1.1" } },
  "node_modules/@prisma/config": { dependencies: { effect: "3.20.0" } },
  "node_modules/miniflare": { dependencies: { ws: "8.21.0" } },
  "node_modules/@node-minify/terser": { dependencies: { terser: "5.46.0" } },
  "node_modules/vite": { peerDependencies: { terser: "^5.16.0" } },
  "node_modules/ws": {},
};

test("reads plain, scoped and self overrides as rules", () => {
  assert.deepEqual(overrideRules({ ...OVERRIDES, wrangler: { ".": "4.170.0" } }), [
    { name: "effect", parent: null, version: "3.22.5" },
    { name: "ws", parent: "miniflare", version: "8.23.1" },
    { name: "terser", parent: "@node-minify/terser", version: "5.51.4" },
    { name: "wrangler", parent: null, version: "4.170.0" },
  ]);
  assert.throws(() => overrideRules({ a: { b: { c: "1.0.0" } } }), /nest it one level only/);
});

test("finds the lowest version a declared range allows", () => {
  for (const [range, expected] of [
    ["8.21.0", [8, 21, 0]],
    ["^5.16.0", [5, 16, 0]],
    ["~3.20.1", [3, 20, 1]],
    [">=8.23.1 <9", [8, 23, 1]],
    ["^1.2.0 || ^2.0.0", [1, 2, 0]],
    ["5.20261119.0-beta", [5, 20261119, 0]],
    ["8.x", [8, 0, 0]],
    ["*", [0, 0, 0]],
    ["<9", [0, 0, 0]],
    ["npm:ws@^8.23.1", [8, 23, 1]],
  ]) {
    assert.deepEqual(minVersion(/** @type {string} */ (range)), expected, String(range));
  }
  assert.throws(() => minVersion("github:websockets/ws"), /Cannot read the range/);
});

test("keeps every override while its parents still ask for the vulnerable version", () => {
  assert.deepEqual(staleOverrides(OVERRIDES, PINNED), []);
});

test("flags a scoped override once its parent asks for the patched version or newer", () => {
  const upgraded = { ...PINNED, "node_modules/miniflare": { dependencies: { ws: "8.25.0" } } };

  assert.deepEqual(staleOverrides(OVERRIDES, upgraded), [
    {
      rule: { name: "ws", parent: "miniflare", version: "8.23.1" },
      reason: "miniflare asks for 8.25.0, which already includes 8.23.1",
    },
  ]);
});

test("judges a scoped override by its parent only, wherever the parent is nested", () => {
  // vite's ^5.16.0 still allows a vulnerable terser, but the override is scoped to
  // @node-minify/terser, which here asks for the patched one.
  /** @type {Record<string, import("./stale-overrides.mjs").LockEntry>} */
  const nested = {
    ...PINNED,
    "node_modules/@opennextjs/aws/node_modules/@node-minify/terser": {
      dependencies: { terser: "5.51.4" },
    },
  };
  delete nested["node_modules/@node-minify/terser"];

  assert.deepEqual(
    staleOverrides(OVERRIDES, nested).map(({ rule }) => rule.name),
    ["terser"],
  );
});

test("keeps a plain override while any dependent still allows the vulnerable version", () => {
  const partly = {
    ...PINNED,
    "node_modules/@prisma/config": { dependencies: { effect: "3.22.5" } },
    "node_modules/other": { dependencies: { effect: "^3.19.0" } },
  };

  assert.deepEqual(staleOverrides(OVERRIDES, partly), []);
  delete partly["node_modules/other"];
  assert.deepEqual(
    staleOverrides(OVERRIDES, partly).map(({ reason }) => reason),
    ["@prisma/config asks for 3.22.5, which already includes 3.22.5"],
  );
});

test("flags an override that nothing depends on any more", () => {
  const removed = { ...PINNED };
  delete removed["node_modules/miniflare"];

  assert.deepEqual(staleOverrides(OVERRIDES, removed), [
    {
      rule: { name: "ws", parent: "miniflare", version: "8.23.1" },
      reason: "nothing depends on ws under miniflare any more",
    },
  ]);
});
