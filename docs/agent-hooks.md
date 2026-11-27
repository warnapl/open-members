# Agent hooks: blocking reads of `.env` and `.env.local`

Claude Code and Codex both load a `PreToolUse` hook from this repository. It stops the agent's file-reading tool from opening the local `.env` file and the `.env.local` override, which `neon init` fills with real database credentials for the [Cloudflare demo](cloudflare-demo.md). The hook is a guardrail against accidental reads. It is not a security boundary: the [uncovered read paths](#uncovered-read-paths) below still reach both files.

| What                | Where                                                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Hook script         | [`scripts/agent-hooks/pre-tool-use.mjs`](../scripts/agent-hooks/pre-tool-use.mjs) (shared by both agents, needs `node`)    |
| Decision logic      | [`scripts/agent-hooks/secret-read-policy.mjs`](../scripts/agent-hooks/secret-read-policy.mjs)                              |
| Tests               | [`scripts/agent-hooks/pre-tool-use.test.mjs`](../scripts/agent-hooks/pre-tool-use.test.mjs), run by `npm run test:scripts` |
| Claude Code config  | [`.claude/settings.json`](../.claude/settings.json)                                                                        |
| Codex config        | [`.codex/hooks.json`](../.codex/hooks.json)                                                                                |
| Protected file list | `PROTECTED_FILES` in `secret-read-policy.mjs`                                                                              |

## Claude Code

- **Event:** `PreToolUse`.
- **Config path:** `.claude/settings.json` (project settings, committed). The handler runs `node` directly with the script path in `args`, so no shell is involved on any platform.
- **Tool scope:** matcher `Read`, the built-in file-reading tool. Claude Code passes `tool_input.file_path` as an absolute path. The hook denies it when it is `<root>/.env` or `<root>/.env.local`, where `<root>` is the checkout that holds the script, `$CLAUDE_PROJECT_DIR`, or the session's `cwd`. Paths compare case-insensitively on Windows. Other files named `.env` (for example `apps/web/.env`) are not matched.

**To enable it:**

1. Install Node.js (see `.nvmrc`) so that `node` is on `PATH`.
2. Start Claude Code at the repository root. Project settings load automatically once you accept the workspace trust prompt. If a session was already running when you pulled this change, start a new one.
3. Run `/hooks` and check that `PreToolUse` → `Read` lists the `node … pre-tool-use.mjs` handler.

To turn hooks off for one run: `claude --settings '{"disableAllHooks": true}'`. A `"disableAllHooks": true` in your user or local settings also turns this hook off, because the project settings do not set the key.

## Codex

- **Event:** `PreToolUse`.
- **Config path:** `.codex/hooks.json` (project layer). `command` is used on macOS and Linux. `commandWindows` wraps the same call in PowerShell, because Codex may run hook commands through `cmd.exe`, which cannot expand `$(git rev-parse --show-toplevel)`. Both forms locate the script from the git root, so they work from any subdirectory.
- **Tool scope:** matcher `^Bash$`. Codex has no dedicated file-reading tool; it reads files through shell commands, and both shell paths (`shell` and unified `exec_command`) are matched as `Bash`. Paths in a command cannot be resolved reliably, so the hook splits `tool_input.command` on whitespace, quotes and shell operators and denies the command when any token's last path segment is `.env` or `.env.local`. `.env.example` passes.

**To enable it:**

1. Install Node.js so that `node` is on `PATH`. On Windows, `powershell.exe` and `git` must also be on `PATH`.
2. Hooks are on by default. If you turned them off, remove `hooks = false` (or the deprecated `codex_hooks = false`) from `[features]` in `~/.codex/config.toml`.
3. Trust the project. Codex loads `.codex/hooks.json` only from trusted projects, so `~/.codex/config.toml` needs `trust_level = "trusted"` under `[projects.'<path to this checkout>']`. Codex adds this when you accept its trust prompt. Each worktree has its own path; if `/hooks` shows nothing in a worktree, trust that path too.
4. Run `/hooks` in the Codex CLI and trust the hook. Codex records trust against a hash of the hook, so after any change to `.codex/hooks.json` the hook is skipped until you trust it again.

Do not use `--dangerously-bypass-hook-trust` to skip step 4 on a branch you have not reviewed: it runs whatever hooks the checkout declares.

## How the hook answers

To deny, the script prints the decision both agents accept and exits 0:

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Blocked by the open-members secret-read hook: …"
  }
}
```

To allow, it prints nothing, so the agent's normal permission flow continues. It denies invalid JSON and calls to the matched tools that lack a valid file path or command. It returns the decision through JSON because a PowerShell wrapper turns a child's exit code 2 into 1, and both agents treat 1 as a non-blocking error.

## Checking it

- Automated: `npm run test:scripts` covers the Read and shell cases, Windows case-insensitive matching, malformed payloads, and the launch commands from both checked-in registrations.
- Claude Code, by hand: ask it to read `.env` and expect `PreToolUse:Read hook error: Blocked by the open-members secret-read hook…`.
- Codex, by hand: ask it to run `cat .env` and expect the same denial.

Do manual checks only in a checkout whose `.env` holds nothing real, such as a fresh copy of `.env.example` from `npm run env:init`. If the hook is not running, the check puts the file's contents in the transcript.

## Uncovered read paths

**Both agents.** The hook fails open, and the read goes through, when:

- `node` (or, for Codex on Windows, `powershell.exe` or `git`) is missing, or the script cannot start.
- The hook times out (10 seconds).
- Hooks are disabled, the project is not trusted (Codex), or the hook has not been reviewed in `/hooks` (Codex).

Commands that load `.env` themselves are never inspected, and some can print its values: `npm run dev`, Prisma CLI commands, `docker compose config` (prints the interpolated `POSTGRES_PASSWORD`), `env` or `printenv` in a shell that sourced `.env`, and any script that opens the file itself. The hook also does not cover files you attach yourself (for example `@.env` in a prompt), or credentials outside the repository such as `~/.codex/auth.json` and `~/.claude`.

**Claude Code.** Only the `Read` tool is matched. These still reach `.env`:

- `Bash` and `PowerShell` commands (`cat .env`, `Get-Content .env`).
- `Grep` with an explicit path or include pattern for `.env` (it prints matching lines).
- MCP servers with file access, if you add any (the repository configures none).
- `Write` can overwrite `.env`; `Edit` needs a prior `Read`, so it is blocked indirectly.

For defence in depth, Claude Code also supports permission deny rules such as `Read(./.env)`, which it applies on a best-effort basis to `Grep`, `Glob` and recognised shell commands. They are not configured here.

**Codex.** Only shell commands are matched, and only by token. These still reach `.env`:

- Names built at run time: globs (`cat .en*`), concatenation (`cat '.e''nv'`), command substitution, or a path read from another file.
- Tools that walk directories: `grep -r`, `rg -uu`, `tar`, `zip`, `git add -f`.
- MCP tools with file access (for example `mcp__filesystem__read_file`), if you add any, and any tool path that Codex documents as opting out of hooks.

The token match also over-blocks: any shell command that names `.env` is denied, including `cp .env.example .env`, `ls .env` and `test -f .env`. Use `npm run env:init` to create `.env`.

## Changing the protected files

Edit `PROTECTED_FILES` in `secret-read-policy.mjs` and add cases to `pre-tool-use.test.mjs`. Any change to `.codex/hooks.json` makes Codex skip the hook until each developer trusts it again in `/hooks`.
