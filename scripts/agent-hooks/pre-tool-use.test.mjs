import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { REPO_ROOT, denialReason } from "./secret-read-policy.mjs";

const HOOK = fileURLToPath(new URL("./pre-tool-use.mjs", import.meta.url));
const ENV_FILE = path.join(REPO_ROOT, ".env");
const ENV_EXAMPLE = path.join(REPO_ROOT, ".env.example");
const options = { roots: [REPO_ROOT] };

/** @param {string} filePath */
const read = (filePath, cwd = REPO_ROOT) => ({
  tool_name: "Read",
  cwd,
  tool_input: { file_path: filePath },
});

/** @param {string | string[]} command */
const shell = (command) => ({ tool_name: "Bash", cwd: REPO_ROOT, tool_input: { command } });

describe("Claude Code Read tool", () => {
  it("denies the repository .env", () => {
    assert.notEqual(denialReason(read(ENV_FILE), options), null);
    assert.notEqual(denialReason(read(".env"), options), null);
    assert.notEqual(denialReason(read("../.env", path.join(REPO_ROOT, "apps")), options), null);
  });

  it("allows .env.example and other files", () => {
    assert.equal(denialReason(read(ENV_EXAMPLE), options), null);
    assert.equal(denialReason(read(path.join(REPO_ROOT, "package.json")), options), null);
  });

  it("matches only the protected paths, not every file named .env", () => {
    assert.equal(denialReason(read(path.join(REPO_ROOT, "apps/web/.env")), options), null);
  });

  it("compares paths case-insensitively on Windows only", () => {
    const upper = read("/REPO/.ENV", "/");
    assert.notEqual(denialReason(upper, { roots: ["/repo"], platform: "win32" }), null);
    assert.equal(denialReason(upper, { roots: ["/repo"], platform: "linux" }), null);
  });
});

describe("Codex shell commands (Bash)", () => {
  for (const command of [
    "cat .env",
    "Get-Content -Raw .env",
    'sed -n 1,20p "./.env"',
    "cd apps && cat ../.env",
    "node -e \"console.log(require('fs').readFileSync('.env', 'utf8'))\"",
    `type ${ENV_FILE}`,
    "type ..\\..\\.env",
    "cp .env.example .env",
  ]) {
    it(`denies: ${command}`, () => {
      assert.notEqual(denialReason(shell(command), options), null);
    });
  }

  it("denies a command passed as an argument vector", () => {
    assert.notEqual(denialReason(shell(["bash", "-lc", "cat .env"]), options), null);
  });

  for (const command of [
    "cat package.json",
    "cat .env.example",
    "npm run env:init",
    "npm run dev",
    "git status",
  ]) {
    it(`allows: ${command}`, () => {
      assert.equal(denialReason(shell(command), options), null);
    });
  }
});

describe("other tools", () => {
  it("allows calls with neither a file path nor a command", () => {
    assert.equal(
      denialReason({ tool_name: "Glob", tool_input: { pattern: "**/*" } }, options),
      null,
    );
  });
});

describe("hook entrypoint", () => {
  /** @param {string} input */
  const run = (input) =>
    spawnSync(process.execPath, [HOOK], { input, encoding: "utf8", env: { ...process.env } });

  it("prints a PreToolUse deny decision for a protected file", () => {
    const result = run(JSON.stringify({ hook_event_name: "PreToolUse", ...read(ENV_FILE) }));
    assert.equal(result.status, 0);
    const output = JSON.parse(result.stdout);
    assert.equal(output.hookSpecificOutput.hookEventName, "PreToolUse");
    assert.equal(output.hookSpecificOutput.permissionDecision, "deny");
    assert.match(output.hookSpecificOutput.permissionDecisionReason, /\.env/);
  });

  it("prints nothing for an allowed file", () => {
    const result = run(JSON.stringify({ hook_event_name: "PreToolUse", ...read(ENV_EXAMPLE) }));
    assert.equal(result.status, 0);
    assert.equal(result.stdout, "");
  });

  it("fails closed with a deny decision on malformed input", () => {
    const result = run("not json");
    assert.equal(result.status, 0);
    const output = JSON.parse(result.stdout);
    assert.equal(output.hookSpecificOutput.permissionDecision, "deny");
    assert.match(output.hookSpecificOutput.permissionDecisionReason, /could not check this call/);
  });
});
