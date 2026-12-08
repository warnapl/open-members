import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  APPROVED,
  IN_PROGRESS,
  planClosedPr,
  planSync,
  readSpecHeader,
  readSpecsFromDisk,
} from "./spec-labels.mjs";

const link = (/** @type {string} */ specPath) => `https://example.test/${specPath}`;

test("the header gives the listed issues and whether the spec is approved", () => {
  const text =
    "# Title\n\nStatus: **Approved, 2026-12-08.** The owner said so.\n\nIssues: #127, #135\n\n## TLDR\n";
  assert.deepEqual(readSpecHeader(text), { issues: [127, 135], approved: true });
});

test("bulleted header lines and other status words are read", () => {
  const text = "# Title\n\n- Status: approved by the product owner.\n- Issues: #128\n";
  assert.deepEqual(readSpecHeader(text), { issues: [128], approved: true });
  const proposed =
    "# Title\n\nStatus: **Proposed, 2026-12-01.** Approved parts follow.\nIssues: #101\n";
  assert.deepEqual(readSpecHeader(proposed), { issues: [101], approved: false });
});

test("a spec without an Issues line is skipped, and one below the header does not count", () => {
  assert.equal(readSpecHeader("# Title\n\nStatus: **Approved.**\n\nStory: [#123](x)\n"), null);
  assert.equal(readSpecHeader("# Title\n\n## Notes\n\nIssues: #5\n"), null);
});

test("a malformed Issues line fails instead of labelling nothing", () => {
  assert.throws(
    () => readSpecHeader("# T\n\nIssues: #127 and #135\n"),
    /Cannot read the Issues line/,
  );
  assert.throws(() => readSpecHeader("# T\n\nIssues:\n"), /Cannot read the Issues line/);
});

test("sync labels the issues of approved specs and clears spec-in-progress", () => {
  const specs = [
    { path: ".ai/specs/a.md", issues: [10, 11], approved: true },
    { path: ".ai/specs/b.md", issues: [12], approved: false },
  ];
  const issues = [
    { number: 11, labels: [IN_PROGRESS, "feature"] },
    { number: 10, labels: [] },
    { number: 12, labels: [IN_PROGRESS] },
  ];
  const changes = planSync(specs, issues, link);
  assert.deepEqual(
    changes.map(({ issue, add, remove }) => ({ issue, add, remove })),
    [
      { issue: 10, add: [APPROVED], remove: [] },
      { issue: 11, add: [APPROVED], remove: [IN_PROGRESS] },
    ],
  );
  assert.match(
    changes[0]?.comment ?? "",
    /\[`\.ai\/specs\/a\.md`\]\(https:\/\/example\.test\/\.ai\/specs\/a\.md\)/,
  );
});

test("sync leaves matching issues alone and removes spec-approved no approved spec lists", () => {
  const specs = [{ path: ".ai/specs/implemented/a.md", issues: [10], approved: true }];
  const issues = [
    { number: 10, labels: [APPROVED] },
    { number: 20, labels: [APPROVED] },
    { number: 30, labels: [IN_PROGRESS] },
  ];
  assert.deepEqual(
    planSync(specs, issues, link).map(({ issue, add, remove }) => ({ issue, add, remove })),
    [{ issue: 20, add: [], remove: [APPROVED] }],
  );
});

test("a closed spec pull request clears spec-in-progress from the issues it listed", () => {
  const specs = [{ path: ".ai/specs/a.md", issues: [10, 11], approved: false }];
  const issues = [
    { number: 11, labels: [IN_PROGRESS] },
    { number: 10, labels: [] },
    { number: 12, labels: [IN_PROGRESS] },
  ];
  const changes = planClosedPr(7, specs, issues);
  assert.deepEqual(
    changes.map(({ issue, remove }) => ({ issue, remove })),
    [{ issue: 11, remove: [IN_PROGRESS] }],
  );
  assert.match(changes[0]?.comment ?? "", /#7 was closed without merging/);
});

test("every spec in the repository has a readable header", () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  assert.doesNotThrow(() => readSpecsFromDisk(root));
});
