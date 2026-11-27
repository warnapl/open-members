// Decides whether a coding agent's tool call reads a protected file. Used by the
// PreToolUse hook in pre-tool-use.mjs for Claude Code (Read tool) and Codex (shell
// commands, matched as Bash). A guardrail, not a security boundary: see docs/agent-hooks.md.
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Repository root of the checkout that contains this script. */
export const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/**
 * Protected files, relative to a repository root: the local settings and the `.env.local`
 * override that `neon init` fills with real database credentials (docs/cloudflare-demo.md).
 */
export const PROTECTED_FILES = [".env", ".env.local"];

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
 * @param {HookPayload | null} payload
 * @param {{ roots: readonly string[], platform?: NodeJS.Platform }} options
 * @returns {string | null}
 */
export function denialReason(payload, { roots, platform = process.platform }) {
  if (typeof payload?.tool_name !== "string" || payload.tool_name.trim() === "") {
    return "The open-members secret-read hook could not check this call (missing tool name).";
  }

  const input = payload.tool_input ?? {};
  const cwd = typeof payload.cwd === "string" && payload.cwd ? payload.cwd : process.cwd();

  if (payload.tool_name === "Read") {
    if (typeof input.file_path !== "string" || input.file_path.trim() === "") {
      return "The open-members secret-read hook could not check this call (missing Read file path).";
    }

    const target = comparable(path.resolve(cwd, input.file_path), platform);
    const protectedPaths = new Set(
      roots.flatMap((root) =>
        PROTECTED_FILES.map((file) => comparable(path.resolve(root, file), platform)),
      ),
    );
    return protectedPaths.has(target) ? reason(input.file_path) : null;
  }

  if (payload.tool_name === "Bash") {
    const command =
      Array.isArray(input.command) && input.command.every((arg) => typeof arg === "string")
        ? input.command.join(" ")
        : input.command;
    if (typeof command !== "string" || command.trim() === "") {
      return "The open-members secret-read hook could not check this call (missing shell command).";
    }

    const hit = command.split(TOKEN_SEPARATORS).find((token) => {
      const name = lastSegment(token);
      return PROTECTED_NAMES.has(platform === "win32" ? name.toLowerCase() : name);
    });
    return hit === undefined ? null : reason(hit);
  }

  return null;
}

/** @param {string} target */
function reason(target) {
  return (
    `Blocked by the open-members secret-read hook: ${target} is a protected file (${PROTECTED_FILES.join(", ")}). ` +
    "Do not try to read it another way; ask the user for the specific non-secret value " +
    "you need. See docs/agent-hooks.md."
  );
}
