// Decides whether a coding agent's tool call reads a protected file. Used by the
// PreToolUse hook in pre-tool-use.mjs for Claude Code (Read tool) and Codex (shell
// commands, matched as Bash). A guardrail, not a security boundary: see docs/agent-hooks.md.
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Repository root of the checkout that contains this script. */
export const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** Protected files, relative to a repository root. */
export const PROTECTED_FILES = [".env"];

const PROTECTED_NAMES = new Set(PROTECTED_FILES.map((file) => path.posix.basename(file)));

/**
 * Shell metacharacters, quotes and separators that can surround a path in a command.
 * Colons are kept so Windows drive letters (C:\...) stay inside one token.
 */
const TOKEN_SEPARATORS = /[\s'"`;|&<>(){},=]+/;

/**
 * @param {string} value
 * @param {NodeJS.Platform} platform
 */
function comparable(value, platform) {
  const resolved = path.resolve(value);
  return platform === "win32" ? resolved.toLowerCase() : resolved;
}

/**
 * Last path segment of a token, accepting both separators (agents on Windows mix them).
 * @param {string} token
 */
function lastSegment(token) {
  const segments = token.split(/[\\/]+/).filter(Boolean);
  return segments.at(-1) ?? "";
}

/**
 * @typedef {object} HookPayload
 * @property {string} [tool_name]
 * @property {string} [cwd]
 * @property {Record<string, unknown>} [tool_input]
 */

/**
 * Returns a denial reason, or null when the call may proceed.
 *
 * - A file tool (Claude Code Read) reports `tool_input.file_path`. It is denied when it
 *   resolves to a protected file under one of `roots`.
 * - A shell tool (Codex Bash) reports `tool_input.command`. Paths in a command cannot be
 *   resolved reliably (cd, variables, globs), so any token whose last path segment is a
 *   protected file name is denied, wherever it points.
 *
 * @param {HookPayload} payload
 * @param {{ roots: readonly string[], platform?: NodeJS.Platform }} options
 * @returns {string | null}
 */
export function denialReason(payload, { roots, platform = process.platform }) {
  const input = payload.tool_input ?? {};
  const cwd = typeof payload.cwd === "string" && payload.cwd ? payload.cwd : process.cwd();

  if (typeof input.file_path === "string") {
    const target = comparable(path.resolve(cwd, input.file_path), platform);
    const protectedPaths = new Set(
      roots.flatMap((root) =>
        PROTECTED_FILES.map((file) => comparable(path.resolve(root, file), platform)),
      ),
    );
    return protectedPaths.has(target) ? reason(input.file_path) : null;
  }

  const command = Array.isArray(input.command) ? input.command.join(" ") : input.command;
  if (typeof command === "string") {
    const hit = command
      .split(TOKEN_SEPARATORS)
      .find((token) => PROTECTED_NAMES.has(lastSegment(token)));
    return hit === undefined ? null : reason(hit);
  }

  return null;
}

/** @param {string} target */
function reason(target) {
  return (
    `Blocked by the open-members secret-read hook: ${target} is a protected file (.env). ` +
    "Do not try to read it another way; ask the user for the specific non-secret value " +
    "you need. See docs/agent-hooks.md."
  );
}
