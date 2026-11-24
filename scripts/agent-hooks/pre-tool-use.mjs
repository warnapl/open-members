// PreToolUse hook shared by Claude Code (.claude/settings.json) and Codex (.codex/hooks.json).
// Reads the hook payload as JSON on stdin. To deny, it prints the PreToolUse decision that
// both agents accept and exits 0; to allow, it prints nothing, so the agent's normal
// permission flow applies. See docs/agent-hooks.md.
//
// Every decision, including "could not parse the payload", goes through stdout JSON with
// exit code 0 rather than exit code 2: wrapper shells on Windows (PowerShell -Command)
// turn a child's exit code 2 into 1, which both agents treat as a non-blocking error.
import { REPO_ROOT, denialReason } from "./secret-read-policy.mjs";

/** @param {string} reason */
function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    }),
  );
}

try {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  const payload = JSON.parse(raw);

  const roots = [REPO_ROOT, process.env.CLAUDE_PROJECT_DIR, payload?.cwd].filter(
    (root) => typeof root === "string" && root !== "",
  );
  const reason = denialReason(payload, { roots });
  if (reason !== null) deny(reason);
} catch (error) {
  // Fail closed: a payload this hook cannot check is denied, never waved through.
  const name = error instanceof Error ? error.name : "UnknownError";
  deny(`The open-members secret-read hook could not check this call (${name}).`);
}
