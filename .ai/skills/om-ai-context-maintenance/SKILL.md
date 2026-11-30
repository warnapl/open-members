---
name: om-ai-context-maintenance
description: Repo-local extension of om-ai-context-maintenance for open-members. Adds a second job beside run rotation, moving story specs that are fully implemented from .ai/specs into .ai/specs/implemented and rewriting every link to them. Everything not covered here follows the installed om-ai-context-maintenance skill.
---

# om-ai-context-maintenance: open-members extension

This file extends `.agents/skills/om-ai-context-maintenance/SKILL.md`. Where they
conflict, this file wins. It adds one job, **moving implemented specs**, and keeps run
rotation, the open-PR protection, the preview, delivery through `om-auto-create-pr`
and every other safety rule from the installed skill.

**Replaces upstream:** nothing. It adds the `--only` argument, a spec step to steps 1–4,
and spec lines to the delegated brief and the report. Check this file when an upgrade
changes those steps.

`${SPECS_DIR}` is `paths.specs` from `.ai/agentic.config.json` (`.ai/specs`). The
mechanics live in `scripts/specs/move-implemented.mjs`, which has its own tests.

## Why

`.ai/specs` holds the story specs that still describe work to build. Once a spec is
built, it is a record of the decision made at the time, and the living description of
the app is in `${SPECS_DIR}/capabilities/`. Implemented specs move to
`${SPECS_DIR}/implemented/` with their filename unchanged.

## When

Run it whenever `.ai/specs` gathers finished specs, and at the latest before each
release (`SDLC.md`, Releases, step 1). It is not scheduled.

## Arguments

- `--only runs` — rotate runs only, as the installed skill does.
- `--only specs` — move implemented specs only.
- Without `--only`, do both in one invocation and one PR. `--dry-run` previews both.

## Which specs move

A spec moves only when **every** condition holds. A spec that fails one, or that cannot
be checked (a failed or truncated tracker lookup), stays where it is and the report
says why. Uncertain means stay.

1. It is a dated story spec at the top of `${SPECS_DIR}`: `YYYY-MM-DD-<slug>.md`. The
   product brief, the engineering standards, `backlog.md` and the `capabilities/`,
   `research/`, `assets/` and `implemented/` folders never move.
2. Its `Status:` line says it is approved.
3. Its tracking issue is closed as completed. The tracking issue is the first issue
   linked on the `Story:` line, or on the `Issue:` line when there is no `Story:` line
   (**get-issue**).
4. At least one **implementation PR** is merged. An implementation PR is a merged PR
   whose Conventional Commit type is not `docs` and whose body has a `Source doc:` line
   naming the spec (**search-prs** for the filename, **get-pr** for the body). A spec
   PR alone does not count.
5. No open PR, draft or ready, names the spec's filename in its body or changes the
   spec file. Fetch every page of open PRs. A PR that is still building a later phase
   keeps the spec in place: on 2026-12-01, draft PR #100 kept
   `2026-11-30-settlement-suggest-and-next.md` because its phase 2 was in progress.

A spec in `implemented/` never moves back. New work on that area gets a new dated spec
that extends or supersedes the old one, as `om-spec-writing` already does.

## Preview (step 2)

For every dated spec at the top of `${SPECS_DIR}`, list its tracking issue and state,
its implementation PRs, any open PR naming it, and the verdict: **move** or **stay**
with the failed condition. Then run:

```sh
node scripts/specs/move-implemented.mjs --dry-run <spec-file-name>...
```

It prints the moves and every file it would rewrite. Stop here for `--dry-run`.

## Delivery (step 3)

Add these steps to the `om-auto-create-pr` brief. It refreshes the selection in its
own worktree before acting, as it does for runs.

1. Run `node scripts/specs/move-implemented.mjs <spec-file-name>...` from the worktree
   root. It `git mv`s each spec into `${SPECS_DIR}/implemented/`, then rewrites every
   reference so links keep working:
   - relative links inside the moved specs, such as `product-brief.md` becoming
     `../product-brief.md`;
   - relative links to the moved specs from any file;
   - repo-root paths, such as `Supersedes: .ai/specs/<file>` lines, ⚠️ superseded
     notices and code comments.

   It leaves `.ai/runs` as written, because run records are history and the rotation
   archives them. It ends with `--check` and fails when any reference to a dated spec
   points at a missing file.

2. In each moved spec, add one line straight after the `Status:` line, separated the
   way the lines around it are:

   ```markdown
   Implemented: [#54](https://github.com/warnapl/open-members/pull/54), [#51](https://github.com/warnapl/open-members/pull/51). Moved to `implemented/` on 2026-12-01.
   ```

   List the implementation PRs from condition 4, newest first, and use the date of
   the run. Change nothing else in the spec.

3. Run `node scripts/specs/move-implemented.mjs --check` and `npm run format:check`.
   Both must pass.
4. When only specs move, the commit message and the PR title are
   `chore(specs): move implemented specs to implemented/`. When runs rotate in the
   same PR, they are `chore(ai): rotate runs and move implemented specs`. The PR body
   lists each moved spec with its tracking issue and implementation PRs, and each
   spec that stayed with its reason. It uses no closing keywords (`closes`, `fixes`,
   `resolves`) for those issues.

## Report (step 4)

Add the moved and kept counts, each kept spec with its reason, and the result of
`--check` to the installed skill's report.

## How other skills find a moved spec

- `om-spec-writing` searches `${SPECS_DIR}` including subfolders for prior specs, so it
  still finds a moved spec and adds the ⚠️ superseded notice to its file in
  `implemented/`. The `Supersedes:` and `Extends:` lines in the new spec must name the
  file's path in `implemented/`.
- `om-followup-issue-from-pr` skips `implemented/` by design.
- `om-auto-implement-spec` and `om-auto-fix-issue` match names at the top of
  `${SPECS_DIR}` only. To work from a moved spec, pass its path.
