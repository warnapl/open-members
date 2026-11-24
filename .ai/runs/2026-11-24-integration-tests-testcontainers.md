# Execution plan: integration tests on PostgreSQL with Testcontainers

Source doc: .ai/specs/2026-11-23-access-sign-in.md
Issue: #11 (Phase 0 only; Phases 1–4 ship on a separate PR stacked on this branch)

## Goal

Add the integration-test level that the engineering standards and the sign-in spec rely on: Vitest tests under `apps/web/tests/integration/` that run against a real PostgreSQL 18.7 started by Testcontainers, with the committed migrations applied.

## Scope

- A Vitest integration project for `apps/web` (`*.int.test.ts` under `tests/integration/`), separate from the unit tests so `npm test` and `npm run check` keep working without Docker.
- A global setup that starts one `postgres:18.7` container per run, applies the committed migrations with `prisma migrate deploy` to a template database, and gives each test file its own database cloned from the template. Each file's `DATABASE_URL` points at its database, so app modules such as `@/server/db` work unchanged.
- Test-data builders for `User` and a credential `Account` (password hashed with Better Auth's hasher, so later sign-in tests can use it). Synthetic data only.
- A smoke test: `init_auth` is applied on an empty database, and a builder-made user is inserted and read back.
- A CI job that runs the integration tests on every ready, non-docs PR and on `main`.
- Docs: the `test:integration` command in `AGENTS.md`, `CONTRIBUTING.md` (if it lists checks), and ADR-0001's pinned Testcontainers version.

## Non-goals

- Domain schema, guards, sign-in or any Phase 1–4 work from the spec.
- Playwright / E2E (deferred by spec Q8).
- Adding integration tests to `npm run check` (they need Docker; CI runs them in their own job).

## Implementation Plan

### Phase 1: Integration test infrastructure

1. Add the pinned Testcontainers dev dependencies, the integration Vitest config, global setup and per-file setup, and the `test:integration` scripts.
2. Add the `User` and credential `Account` builders and the smoke test.
3. Add the CI job and update the docs.

## Risks

- Testcontainers needs a running Docker daemon. Local runs without Docker fail fast with a clear message; CI runs on `ubuntu-latest`, which has Docker.
- `prisma migrate deploy` runs through the Prisma CLI in a child process. It reads `DATABASE_URL` from the environment, which takes precedence over the root `.env`.

## Progress

PR: #33

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Integration test infrastructure

- [x] 1.1 Add Testcontainers, the integration Vitest project and its setup — 2fefb72e
- [x] 1.2 Add User and credential Account builders and the smoke test — 2bf3caac
- [x] 1.3 Add the CI job and update the docs — bf1cd5b0
