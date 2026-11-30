import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  brokenSpecReferences,
  isDatedSpecName,
  isInScope,
  rewriteReferences,
} from "./move-implemented.mjs";

const SIGN_IN = ".ai/specs/2026-11-23-access-sign-in.md";
const SIGN_IN_MOVED = ".ai/specs/implemented/2026-11-23-access-sign-in.md";
const CARD = ".ai/specs/2026-11-26-member-panel-card.md";
const CARD_MOVED = ".ai/specs/implemented/2026-11-26-member-panel-card.md";
const moved = new Map([
  [SIGN_IN, SIGN_IN_MOVED],
  [CARD, CARD_MOVED],
]);

test("a moved spec's links are rewritten relative to its new folder", () => {
  const content = [
    "Design authority: [product brief](product-brief.md) · [ADR](../../docs/adr/0001-tech-stack.md)",
    "Review: [pre-implementation](../analysis/pre-implement.md#findings)",
    "See the [#21 spec](2026-11-26-member-panel-card.md) and [#87](2026-11-30-settlement-next.md).",
    "Mockup: ![screen](assets/sign-in/current-01.png) · [web](https://example.com/a.md) · [top](#tldr)",
  ].join("\n");

  assert.equal(
    rewriteReferences(content, { from: SIGN_IN, to: SIGN_IN_MOVED, moved }),
    [
      "Design authority: [product brief](../product-brief.md) · [ADR](../../../docs/adr/0001-tech-stack.md)",
      "Review: [pre-implementation](../../analysis/pre-implement.md#findings)",
      "See the [#21 spec](2026-11-26-member-panel-card.md) and [#87](../2026-11-30-settlement-next.md).",
      "Mockup: ![screen](../assets/sign-in/current-01.png) · [web](https://example.com/a.md) · [top](#tldr)",
    ].join("\n"),
  );
});

test("repo-root paths to a moved spec gain the implemented folder", () => {
  const content = [
    "Supersedes: .ai/specs/2026-11-23-access-sign-in.md — sections: E10",
    "> ⚠️ Superseded by `.ai/specs/2026-11-26-member-panel-card.md` (2026-11-26)",
    "Extends: .ai/specs/2026-11-30-settlement-next.md",
    "Already moved: .ai/specs/implemented/2026-11-23-access-sign-in.md",
  ].join("\n");

  assert.equal(
    rewriteReferences(content, {
      from: ".ai/specs/2026-11-30-settlement-next.md",
      to: ".ai/specs/2026-11-30-settlement-next.md",
      moved,
    }),
    [
      "Supersedes: .ai/specs/implemented/2026-11-23-access-sign-in.md — sections: E10",
      "> ⚠️ Superseded by `.ai/specs/implemented/2026-11-26-member-panel-card.md` (2026-11-26)",
      "Extends: .ai/specs/2026-11-30-settlement-next.md",
      "Already moved: .ai/specs/implemented/2026-11-23-access-sign-in.md",
    ].join("\n"),
  );
});

test("a file that stays rewrites only links to moved specs", () => {
  const file = ".ai/specs/capabilities/access.md";
  const content = [
    "Source: [sign-in](../2026-11-23-access-sign-in.md#e10) · [brief](./../product-brief.md)",
    "[card]: ../2026-11-26-member-panel-card.md",
    "// Phase 3 of the spec (.ai/specs/2026-11-23-access-sign-in.md).",
  ].join("\n");

  assert.equal(
    rewriteReferences(content, { from: file, to: file, moved }),
    [
      "Source: [sign-in](../implemented/2026-11-23-access-sign-in.md#e10) · [brief](./../product-brief.md)",
      "[card]: ../implemented/2026-11-26-member-panel-card.md",
      "// Phase 3 of the spec (.ai/specs/implemented/2026-11-23-access-sign-in.md).",
    ].join("\n"),
  );
});

test("links from a root-level file and directory links keep their shape", () => {
  const content =
    "[specs](.ai/specs) · [sign-in](.ai/specs/2026-11-23-access-sign-in.md) · [research](research/)";
  assert.equal(
    rewriteReferences(content, { from: "AGENTS.md", to: "AGENTS.md", moved }),
    "[specs](.ai/specs) · [sign-in](.ai/specs/implemented/2026-11-23-access-sign-in.md) · [research](research/)",
  );
  assert.equal(
    rewriteReferences("[research](research/)", { from: SIGN_IN, to: SIGN_IN_MOVED, moved }),
    "[research](../research/)",
  );
});

test("broken references to dated specs are reported, others are ignored", () => {
  const exists = (/** @type {string} */ p) =>
    p === SIGN_IN_MOVED || p === ".ai/specs/product-brief.md";
  const content = [
    "Supersedes: .ai/specs/2026-11-23-access-sign-in.md",
    "Moved: .ai/specs/implemented/2026-11-23-access-sign-in.md",
    "[card](../2026-11-26-member-panel-card.md) · [ok](../implemented/2026-11-23-access-sign-in.md)",
    "[brief](../product-brief.md) · [other](../../docs/missing.md)",
  ].join("\n");

  assert.deepEqual(brokenSpecReferences(content, ".ai/specs/capabilities/access.md", exists), [
    ".ai/specs/2026-11-23-access-sign-in.md",
    "../2026-11-26-member-panel-card.md",
  ]);
});

test("only dated story specs can be moved", () => {
  assert.equal(isDatedSpecName("2026-11-23-access-sign-in.md"), true);
  for (const name of [
    "product-brief.md",
    "backlog.md",
    "../2026-11-23-x.md",
    "2026-11-23-x.md.bak",
  ]) {
    assert.equal(isDatedSpecName(name), false, name);
  }
});

test("run records, vendored skills and this helper are never rewritten", () => {
  assert.equal(isInScope(".ai/specs/capabilities/access.md"), true);
  assert.equal(isInScope("packages/core/src/member-suggestion.ts"), true);
  assert.equal(isInScope(".ai/runs/2026-11-24-access-sign-in.md"), false);
  assert.equal(isInScope(".agents/skills/om-spec-writing/SKILL.md"), false);
  assert.equal(isInScope(".claude/skills/om-spec-writing/SKILL.md"), false);
  assert.equal(isInScope("docs/diagram.png"), false);
  assert.equal(isInScope("scripts/specs/move-implemented.test.mjs"), false);
});

test("the command moves a spec into a new implemented folder and fixes the links", () => {
  const script = fileURLToPath(new URL("./move-implemented.mjs", import.meta.url));
  const repo = mkdtempSync(path.join(tmpdir(), "move-implemented-"));
  try {
    /** @param {string} file @param {string} content */
    const write = (file, content) => {
      mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
      writeFileSync(path.join(repo, file), content);
    };
    write(".ai/specs/product-brief.md", "# Brief\n");
    write(
      ".ai/specs/2026-11-23-access-sign-in.md",
      "Status: approved\n[brief](product-brief.md)\n",
    );
    write(".ai/specs/capabilities/access.md", "Source: .ai/specs/2026-11-23-access-sign-in.md\n");
    write(
      ".ai/runs/2026-11-24-access-sign-in.md",
      "Spec: .ai/specs/2026-11-23-access-sign-in.md\n",
    );
    const git = (/** @type {string[]} */ ...args) =>
      execFileSync("git", args, { cwd: repo, encoding: "utf8" });
    git("init", "--quiet");
    git("config", "core.autocrlf", "false");
    git("add", ".");

    execFileSync(process.execPath, [script, "2026-11-23-access-sign-in.md"], {
      cwd: repo,
      encoding: "utf8",
    });

    const read = (/** @type {string} */ file) => readFileSync(path.join(repo, file), "utf8");
    assert.equal(
      read(".ai/specs/implemented/2026-11-23-access-sign-in.md"),
      "Status: approved\n[brief](../product-brief.md)\n",
    );
    assert.equal(
      read(".ai/specs/capabilities/access.md"),
      "Source: .ai/specs/implemented/2026-11-23-access-sign-in.md\n",
    );
    assert.equal(
      read(".ai/runs/2026-11-24-access-sign-in.md"),
      "Spec: .ai/specs/2026-11-23-access-sign-in.md\n",
    );
    assert.deepEqual(git("ls-files", ".ai/specs").split("\n").filter(Boolean), [
      ".ai/specs/capabilities/access.md",
      ".ai/specs/implemented/2026-11-23-access-sign-in.md",
      ".ai/specs/product-brief.md",
    ]);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
