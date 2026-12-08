# Club setup: `npm run setup` creates the Organization, its Rate and the first Operator (#123)

Source doc: .ai/specs/2026-12-08-club-setup-first-install.md

## Goal

Whoever installs Open Members for a real club runs `npm run setup`, gives the Organization's name, currency and monthly Rate and the first Operator's name, email and password (as parameters or at prompts), and then signs in to „Zaplecze” as an Operator who is not a Member. Setup refuses a database that is not migrated or already holds an Organization or an account.

## Scope

The spec's one phase, in one PR (spec, Phasing).

- `apps/web/src/features/auth/password-policy.ts`: `MIN_NEW_PASSWORD_LENGTH`, `newPasswordProblems`.
- New `apps/web/src/features/organization/schemas.ts` (`organizationNameSchema`).
- New `apps/web/src/server/env-schemas.ts` (slug and database URL schemas), used by `env.ts`.
- New `apps/web/src/features/setup/`: `schemas.ts`, `run-setup.ts`, `terminal.ts`, `cli.ts`, `env-files.ts`, with unit tests.
- New `apps/web/scripts/setup.ts`; `setup` scripts in the root and web `package.json`.
- `tests/integration/setup.int.test.ts`.
- Docs: `docs/hosting-options.md`, `docs/development.md`, `README.md`, `.env.example`, engineering standards.
- Archive the Delta into `.ai/specs/capabilities/setup.md`.

## Non-goals

- No schema change, migration, page, route or Server Action. No new dependency.
- `npm run reset-password` (#124), Organization rename (#125), Rate editing (#126) and the first-run screen (packaging) are separate.
- The demo seed's `.env`-only loading is reported, not changed (spec, Proposed Solution).

## Decisions recorded for this run

- The configuration loader lives in `src/features/setup/env-files.ts` (a pure function over a file reader) so the "set variables, then `.env.local`, then `.env`" order is unit-tested with fixture files; the entry only passes the root directory.
- Prompt and error messages are English, like the seed's and the other CLI output; UI text stays Polish. The confirmation formats amounts with the app's `formatMoney` when it is importable without `@/`, otherwise as `<major>,<minor> <currency>`.

## Implementation plan

### Phase 1: `npm run setup`

1. Password policy with a table-driven unit test.
2. Answer rules: organization name schema, setup schemas, shared env schemas.
3. Database checks and the write, with `tests/integration/setup.int.test.ts`.
4. Hidden prompt and the command flow, with in-memory stream tests.
5. Entry and scripts; `--help` from the root; a manual run and a browser sign-in.
6. Docs.
7. Archive the Delta into `.ai/specs/capabilities/setup.md`.

## Risks

- The credential row is written outside Better Auth's sign-up; the integration test signs in through `signInAction`, so a Better Auth change fails CI.
- Raw-mode input differs per terminal (Git Bash/mintty sees no TTY, spec E6); the hidden prompt is unit-tested with a fake TTY stream and tried manually in PowerShell.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: `npm run setup`

- [ ] 1.1 Password policy
- [ ] 1.2 Answer rules and shared env schemas
- [ ] 1.3 Database checks and the write
- [ ] 1.4 Hidden prompt and the command flow
- [ ] 1.5 Entry and scripts
- [ ] 1.6 Docs
- [ ] 1.7 Archive the Delta
