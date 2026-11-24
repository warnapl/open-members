# Execution plan: register a secret-read hook for Claude Code and Codex

Source doc: user request in an agent session (no spec or issue)
Branch: `feat/register-secret-read-hook`

## Goal

Register a `PreToolUse` hook for Claude Code and Codex that denies the agents' file-reading tool access to the local `.env`. Document how to enable the hook and what it does not cover, and record the repository's enabled agent tools, permissions and secret storage in `docs/security-notes.md`.

## Scope

- One Node script shared by both agents: `scripts/agent-hooks/pre-tool-use.mjs` (entrypoint) and `secret-read-policy.mjs` (decision logic).
- Claude Code: `.claude/settings.json`, matcher `Read`. Denies `<root>/.env` by exact path.
- Codex: `.codex/hooks.json`, matcher `^Bash$`. Codex has no dedicated file-reading tool; it reads through shell commands (`shell` and `exec_command`, both matched as `Bash`). Denies any command with a token whose last path segment is `.env`.
- Tests in `scripts/agent-hooks/pre-tool-use.test.mjs`, picked up by `npm run test:scripts` (part of `npm run check`).
- Docs: `docs/agent-hooks.md`, `docs/security-notes.md`, and one rule in `AGENTS.md`.

## Non-goals

- Claude Code `permissions.deny` rules such as `Read(./.env)`. Mentioned in the docs as defence in depth, not configured.
- Covering `Bash`/`Grep` in Claude Code, or MCP file tools in either agent.
- Changing anyone's user-level agent settings, project trust or hook trust.

## Decisions

- **Deny through stdout JSON, exit 0, for every decision.** Both agents accept `hookSpecificOutput.permissionDecision: "deny"`. Exit code 2 was rejected: a PowerShell `-Command` wrapper turns a child's exit code 2 into 1, which both agents treat as a non-blocking error (fail open). Unparseable input is denied the same way.
- **Claude Code runs `node` with `args`** (no shell), with `${CLAUDE_PROJECT_DIR}` in the script path, so it behaves the same with Git Bash or PowerShell.
- **Codex `commandWindows` wraps the call in PowerShell.** The POSIX `command` uses `$(git rev-parse --show-toplevel)`, which fails under `cmd.exe` (Cannot find module, exit 1, fail open). The wrapper was checked under `cmd.exe`, PowerShell and Git Bash, from a subdirectory.
- **Codex matching is by file name, not path**, because `cd`, variables and relative paths make command paths unresolvable. Over-blocking (`cp .env.example .env`) is accepted and documented; `npm run env:init` is the alternative.
- **No test fixtures in the repository.** `hook-denied.txt` and `hook-allowed.txt` (dummy text) were used for the first live check, then removed: `.env` is the only protected file, and the unit tests use `.env` and `.env.example` paths without opening them.
- **Docs live in `docs/`**, next to the other developer-facing docs (`architecture.md`, `hosting-options.md`).

## Risks

- The hook is a guardrail, not a boundary. Uncovered read paths are listed in `docs/agent-hooks.md`.
- It fails open when `node` is missing, on timeout, when hooks are disabled, or (Codex) when the project or hook is not trusted.
- Every edit to `.codex/hooks.json` makes Codex skip the hook until each developer trusts it again in `/hooks`.

## Verification

- `npm run check`: passed (format, lint, typecheck, Vitest, and the script tests including the hook tests).
- Claude Code 2.1.318, headless `claude -p` limited to `Read`, run while the temporary fixtures still existed: `hook-allowed.txt` returned its first line; `hook-denied.txt` was blocked with `PreToolUse:Read hook error: Blocked by the open-members secret-read hook…`. Not run against the real `.env`, so its contents could not reach a transcript.
- Codex 0.172.0: the `command` and `commandWindows` strings from `.codex/hooks.json` were run under `cmd.exe`, PowerShell and Git Bash with denied, allowed and malformed payloads; all gave the expected decision. **Not verified inside a live Codex session**: that needs the worktree trusted and the hook trusted in `/hooks`, and the one-off `--dangerously-bypass-hook-trust` run was blocked by the agent's auto-mode classifier.

## Progress

PR: not opened

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Secret-read hook

- [x] 1.1 Add the shared hook script and tests — 50e84d0e
- [x] 1.2 Register the hook in `.claude/settings.json` and `.codex/hooks.json` — b283e462
- [x] 1.3 Add `docs/agent-hooks.md`, `docs/security-notes.md` and the `AGENTS.md` rule — 7976da86
- [ ] 1.4 Live check in Codex: trust the hook in `/hooks`, then `cat .env` in a checkout whose `.env` is a fresh copy of `.env.example`
