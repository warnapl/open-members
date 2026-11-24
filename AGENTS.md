# Notes for coding agents

**Read [.ai/specs/product-brief.md](.ai/specs/product-brief.md) first.** It describes what we are building, for whom, and what is out of scope for the MVP. It is the single source of truth for scope; the product interview it cites is in [.ai/specs/research](.ai/specs/research). Quote the brief rather than paraphrase when scope is in question.

**Then read [.ai/specs/engineering-standards.md](.ai/specs/engineering-standards.md) before changing anything.** It is the agreed architecture and coding conventions: repository layout, naming, server-side role and ownership checks, input validation, where dues logic belongs, and test placement. Decisions behind it are in [docs/adr](docs/adr).

## Setup (from the repository root)

```sh
npm install           # installs dependencies and generates the Prisma client
npm run env:init      # creates .env from .env.example if missing
npm run db:up         # starts PostgreSQL 18 (Docker Compose service "postgres") and waits for health
npm run db:migrate    # applies committed migrations
npm run dev           # http://localhost:3000 ; health check at /healthz
```

Docker Desktop must be running for `db:up`.

## Checks (run before finishing)

```sh
npm run check         # prettier --check, eslint, tsc (all workspaces), vitest, CI script tests
npm run build         # next build
npm run test:integration  # integration tests on PostgreSQL via Testcontainers (needs Docker)
```

## Rules that are easy to miss

- Dues and settlement rules belong in `packages/core`, which must stay pure: no I/O, no clock, no dependencies. ESLint enforces this.
- Build domain features only from approved story specs in `.ai/specs/`.
- Every Server Action and page calls an authorization guard. Every query filters by `organizationId`.
- Next.js 16.4 differs from older versions. Read `node_modules/next/dist/docs/` before writing Next.js code (see `apps/web/AGENTS.md`).
- To create a migration: `npm run db:migrate -w @open-members/web -- --name <snake_case_change>`. The root script does not forward `--name`, so Prisma would wait for an interactive prompt.
- PR titles must be Conventional Commits (`type(scope): description`, at most 72 characters). The title becomes the squash commit on `main`, and CI checks it.
- CI skips draft PRs: green CI on a draft means nothing ran. Run `npm run check` locally while drafting, and mark the PR ready to get CI. A PR that changes only documentation (`*.md`, `docs/`, `.ai/`, `.agents/`, `.claude/`) runs only the format check; the rules are in `scripts/ci/change-scope.mjs`.
- Never run `prisma migrate reset` or delete database volumes without the user's explicit consent.
- Never read `.env`. A `PreToolUse` hook blocks it for Claude Code and Codex; if a read is denied, ask the user for the non-secret value you need instead of working around it. See [docs/agent-hooks.md](docs/agent-hooks.md) and [docs/security-notes.md](docs/security-notes.md).
- Pinned versions are deliberate (TypeScript 6, Prisma 7, ESLint 9). Install Prisma only with an exact version. Do not upgrade majors without updating ADR-0001.
