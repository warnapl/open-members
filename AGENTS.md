# Notes for coding agents

Read these before changing anything:

- [Product brief](.ai/specs/product-brief.md): what we build, for whom, and what is out of scope. It decides scope; quote it rather than paraphrase.
- [Engineering standards](.ai/specs/engineering-standards.md): architecture, naming, validation and test placement. The decisions behind them are in [docs/adr](docs/adr).
- Story specs in [.ai/specs](.ai/specs), named `YYYY-MM-DD-<story>.md`. Build a domain feature only from a spec whose status line says it is approved. A dated spec records a decision made at the time. Specs whose work has all merged move to [.ai/specs/implemented](.ai/specs/implemented) (see `om-ai-context-maintenance` in [.ai/skills](.ai/skills)). How the app behaves now is in [.ai/specs/capabilities](.ai/specs/capabilities).
- Skills: the installed workflow skills are in [.agents/skills](.agents/skills), copied to `.claude/skills`.

## Project phase

The MVP is complete. It shipped as 0.1.0 on 2026-11-29. Its decisions in the product brief are the baseline: a decision changes only through a superseding row approved by the product owner, never by being reopened in passing. Don't ask whether new work belongs to the MVP or comes after it; all new work comes after it. Items parked during the MVP are in issue #10. Releases happen when the maintainer decides there is enough to ship, not on a schedule.

Before editing a module, read its notes. They may not load on their own:

- [apps/web/AGENTS.md](apps/web/AGENTS.md): Next.js, guards and Server Actions, the design system, Prisma.
- [packages/core/AGENTS.md](packages/core/AGENTS.md): the pure dues and membership rules.

## Setup (from the repository root)

```sh
npm install           # installs dependencies and generates the Prisma client
npm run env:init      # creates .env from .env.example if missing
npm run db:up         # starts PostgreSQL 18 in Docker and waits for health
npm run db:migrate    # applies committed migrations
npm run dev           # http://localhost:3000 ; health check at /healthz
```

Docker Desktop must be running for `db:up`.

## Checks and done

```sh
npm run check             # format, lint, typecheck, unit tests, CI script tests
npm run build             # next build
npm run test:integration  # PostgreSQL via Testcontainers (needs Docker)
npm run test:e2e          # Playwright against the built app (needs Docker and npm run build)
```

A task is done when `npm run check` and `npm run build` pass, `npm run test:integration` passes if you touched the schema, queries, guards or actions, `npm run test:e2e` passes if you touched a page or a journey the E2E tests cover, and every changed behaviour has a test. End with the commands you ran and their results. Name any check you could not run and why.

## How to work

- Before editing, read the spec or issue, the code it touches and its tests.
- Keep the change to the task. Fix a bug with the smallest change plus a regression test. Report unrelated problems instead of fixing them.
- Carry the task through to done. Do not stop to announce the next step, offer to continue, or list choices that do not block the work.
- Stop and ask when the work needs a scope or product decision that the brief and an approved spec do not settle, or an architecture or stack decision (including a new dependency). Present it in chat and wait for approval before creating files.
- Other agents work in parallel worktrees on this machine. They share the one PostgreSQL container and its volume (Compose project `open-members`). Stop the dev servers and background jobs you started. Never stop or reset a container or process you did not start.
- Never read `.env`. A `PreToolUse` hook blocks it for Claude Code and Codex; if a read is denied, ask the user for the non-secret value you need instead of working around it. See [docs/agent-hooks.md](docs/agent-hooks.md) and [docs/security-notes.md](docs/security-notes.md).

## Subagents

- Use subagents when the work splits cleanly: searches across many files, an independent review, or parts that touch separate files. Do small or tightly coupled work yourself.
- When your tool lets you choose the subagent's model, pick the smallest one that can do the task. A small, fast model suits read-only searches, file lookups and summaries. Keep your own model for code changes, reviews, and anything touching authorization, ownership or dues rules. If you are unsure, keep your own model.
- A subagent does not see your conversation. Give it a self-contained brief: the goal, the specs and files to read, the rules from this file that apply, and what done means.
- Subagents that edit files work in their own worktree or on files no other agent edits.
- One agent owns the branch and the PR. A subagent returns its changes or findings. It does not commit, push, open a PR or start further subagents unless its brief says so.
- Treat a subagent's report as a claim. Read its diff and rerun the checks before you call the work done. Stop subagents you no longer need.

## Ownership and roles

- Roles are per Organization: `member` and `operator`. Being a Member is having a member profile there. Other roles are rows in `organization_roles`. An Operator need not be a Member: without a profile they get „Zaplecze” only.
- Every page, Server Action and route handler checks the caller on the server. Only `/`, `/healthz` and `/sign-in` are public. Hiding something in the UI is never security.
- Every data function takes `OrgContext` first and filters by `ctx.organizationId`; Member code takes a `MemberContext` and also filters by `ctx.memberId`. The Organization comes from `ctx`, never from input.
- Another Organization's record is answered like a missing one: `notFound()` on a page, `<area>.not_found` from an action.
- The Member panel never takes an ID in the URL. It shows only the signed-in Member's own data.
- Dues rules belong in `packages/core`.

How these rules are built and tested is in [apps/web/AGENTS.md](apps/web/AGENTS.md). The full rules are in the standards, under "Server-side role and ownership checks".

## Pull requests and merging

- Gitflow ([ADR-0005](docs/adr/0005-gitflow-branching.md)): `develop` is the default and integration branch, and `main` holds released code only. Branch from `develop` (`feat/…`, `fix/…`, `docs/…`, `chore/…`) and target `develop` with the PR. Never commit to `develop` or `main` directly.
- The PR title is a Conventional Commit (`type(scope): description`, at most 72 characters). It becomes the squash commit on `develop`, and CI checks it.
- CI skips draft PRs. Run `npm run check` while drafting and mark the PR ready to get CI. A docs-only PR runs only the format check (`scripts/ci/change-scope.mjs`).
- Your job ends at a ready, green PR. A maintainer squash-merges it. Merge only when a maintainer asks. Releases (a `develop` → `main` PR merged with a merge commit, then a tag) and hotfixes are the maintainer's call. The process is in [SDLC.md](SDLC.md).

## Never without the user's explicit consent

- Run `prisma migrate reset` or delete database volumes.
- Upgrade a pinned major version (TypeScript 6, Prisma 7, ESLint 9). Doing so also requires updating [ADR-0001](docs/adr/0001-tech-stack.md).
