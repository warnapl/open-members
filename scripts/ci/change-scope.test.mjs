import assert from "node:assert/strict";
import { test } from "node:test";

import { isDocumentation, touchesApplication } from "./change-scope.mjs";

test("documentation and agent context are not application code", () => {
  for (const path of [
    "README.md",
    "apps/web/AGENTS.md",
    "docs/adr/0001-stack.md",
    "docs/diagram.png",
    ".ai/specs/product-brief.md",
    ".ai/agentic.config.json",
    ".agents/skills/om-backlog/SKILL.md",
    ".claude/skills/om-backlog/SKILL.md",
    "LICENSE",
  ]) {
    assert.equal(isDocumentation(path), true, path);
  }
});

test("code, configuration and workflows are application code", () => {
  for (const path of [
    "packages/core/src/dues.ts",
    "apps/web/prisma/schema.prisma",
    "apps/web/src/app/page.mdx",
    "package.json",
    "package-lock.json",
    ".github/workflows/ci.yml",
    ".github/dependabot.yml",
    "scripts/ci/change-scope.mjs",
    "compose.yaml",
    ".nvmrc",
    "apps/web/LICENSE",
  ]) {
    assert.equal(isDocumentation(path), false, path);
  }
});

test("a pull request touches the application unless every file is documentation", () => {
  assert.equal(touchesApplication(["README.md", "docs/adr/0004-x.md"]), false);
  assert.equal(touchesApplication(["README.md", "packages/core/src/dues.ts"]), true);
});

test("an empty diff runs the full suite", () => {
  assert.equal(touchesApplication([]), true);
});
