import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { REPO_ROOT, denialReason } from "./secret-read-policy.mjs";

const HOOK = fileURLToPath(new URL("./pre-tool-use.mjs", import.meta.url));
const ENV_FILE = path.join(REPO_ROOT, ".env");
const ENV_LOCAL = path.join(REPO_ROOT, ".env.local");
const ENV_EXAMPLE = path.join(REPO_ROOT, ".env.example");
const options = { roots: [REPO_ROOT] };
const exampleCommand = "cat .env.example";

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

  it("denies the repository .env.local override", () => {
    assert.notEqual(denialReason(read(ENV_LOCAL), options), null);
    assert.notEqual(denialReason(read(".env.local"), options), null);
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
    "cat .env.local",
    "Get-Content apps/../.env.local",
  ]) {
    it(`denies: ${command}`, () => {
      assert.notEqual(denialReason(shell(command), options), null);
    });
  }

  it("denies a command passed as an argument vector", () => {
    assert.notEqual(denialReason(shell(["bash", "-lc", "cat .env"]), options), null);
  });

  it("matches protected filenames case-insensitively on Windows only", () => {
    const call = shell("type .ENV");
    assert.notEqual(denialReason(call, { ...options, platform: "win32" }), null);
    assert.equal(denialReason(call, { ...options, platform: "linux" }), null);
  });

  for (const command of [
    "cat package.json",
    exampleCommand,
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

  it("names every protected file in the denial", () => {
    const result = run(JSON.stringify({ hook_event_name: "PreToolUse", ...read(ENV_LOCAL) }));
    const output = JSON.parse(result.stdout);
    assert.equal(output.hookSpecificOutput.permissionDecision, "deny");
    assert.match(output.hookSpecificOutput.permissionDecisionReason, /\.env, \.env\.local/);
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

  for (const [description, payload] of /** @type {const} */ ([
    ["missing tool name", { tool_input: { command: exampleCommand } }],
    ["missing command", { tool_name: "Bash", tool_input: {} }],
    ["non-string command argument", { tool_name: "Bash", tool_input: { command: [true] } }],
    ["non-string Read file path", { tool_name: "Read", tool_input: { file_path: 123 } }],
  ])) {
    it(`fails closed with valid JSON and ${description}`, () => {
      const result = run(JSON.stringify({ hook_event_name: "PreToolUse", ...payload }));
      assert.equal(result.status, 0);
      assert.equal(JSON.parse(result.stdout).hookSpecificOutput.permissionDecision, "deny");
    });
  }
});

describe("checked-in hook registrations", () => {
  it("runs the Claude Code Read registration with its project directory placeholder", () => {
    const settings = JSON.parse(
      readFileSync(path.join(REPO_ROOT, ".claude/settings.json"), "utf8"),
    );
    const registration = settings.hooks.PreToolUse.find(
      (/** @type {{ matcher: string }} */ entry) => entry.matcher === "Read",
    );
    assert.ok(registration);
    const [handler] = registration.hooks;
    const args = handler.args.map((/** @type {string} */ arg) =>
      arg.replace("${CLAUDE_PROJECT_DIR}", REPO_ROOT),
    );
    for (const [file, denied] of /** @type {const} */ ([
      [ENV_FILE, true],
      [ENV_EXAMPLE, false],
    ])) {
      const result = spawnSync(handler.command, args, {
        cwd: path.join(REPO_ROOT, "scripts"),
        input: JSON.stringify({ hook_event_name: "PreToolUse", ...read(file) }),
        encoding: "utf8",
      });
      assertHookDecision(result, denied);
    }
  });

  it("runs the Codex Bash registration from a subdirectory with the platform command", () => {
    const settings = JSON.parse(readFileSync(path.join(REPO_ROOT, ".codex/hooks.json"), "utf8"));
    const registration = settings.hooks.PreToolUse.find(
      (/** @type {{ matcher: string }} */ entry) => new RegExp(entry.matcher).test("Bash"),
    );
    assert.ok(registration);
    const [handler] = registration.hooks;
    const command = process.platform === "win32" ? handler.commandWindows : handler.command;
    for (const [input, denied] of /** @type {const} */ ([
      ["cat ../.env", true],
      [exampleCommand, false],
    ])) {
      const result = spawnSync(command, {
        cwd: path.join(REPO_ROOT, "scripts"),
        input: JSON.stringify({ hook_event_name: "PreToolUse", ...shell(input) }),
        encoding: "utf8",
        shell: true,
      });
      assertHookDecision(result, denied);
    }
  });
});

/**
 * @param {import("node:child_process").SpawnSyncReturns<string>} result
 * @param {boolean} denied
 */
function assertHookDecision(result, denied) {
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  if (denied) {
    assert.equal(JSON.parse(result.stdout).hookSpecificOutput.permissionDecision, "deny");
  } else {
    assert.equal(result.stdout, "");
  }
}
