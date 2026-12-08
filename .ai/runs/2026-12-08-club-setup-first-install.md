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

- The configuration loader lives in `src/features/setup/install-files.ts` (`loadInstallEnv`, beside `listMigrationNames`) so the "set variables, then `.env.local`, then `.env`" order is unit-tested with fixture files; the entry only passes the root directory.
- Prompt and error messages are English, like the seed's and the other command output; UI text stays Polish. The answer schemas carry codes as messages (`messages.ts` maps them), so #125's Polish form can reuse `organizationNameSchema`. The confirmation formats amounts with the app's `formatMoney`.
- Parameters are parsed with `parseArgs` in non-strict mode with `tokens`, then checked by hand: an unknown parameter is refused exactly as strict mode would, but named by its name only, and a stray argument is not echoed at all (strict mode's own messages would echo `npm run setup -- secret`). A value starting with `-` needs `--option=value`, so `--email --yes` is refused rather than read as an email.
- The "not migrated" check asks `to_regclass('_prisma_migrations')` instead of catching PostgreSQL `42P01`: the same outcome without relying on how the driver adapter wraps the error.
- The command flow takes the database as an injected `SetupDatabase` (`check`, `write`, `close`) built by the entry from a Prisma client, so the unit tests prove a declined confirmation never writes without a database.
- A database whose migrations are both missing and unknown answers `setup.database_newer`: updating the code comes first.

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
- Raw-mode input differs per terminal (Git Bash/mintty sees no TTY, spec E6). The hidden prompt is unit-tested with a fake TTY stream; the agent's shell has no TTY, so the interactive prompt was not tried by hand in this run. The manual run used `--password-stdin` against a throwaway PostgreSQL container, then a browser sign-in.

## Progress

PR: #144

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: `npm run setup`

- [x] 1.1 Password policy — a0847600
- [x] 1.2 Answer rules and shared env schemas — de0d21d6
- [x] 1.3 Database checks and the write — b80a6dc8
- [x] 1.4 Hidden prompt and the command flow — c5229e17
- [x] 1.5 Entry and scripts — 4b067028
- [x] 1.6 Docs — 0da3d3f8
- [x] 1.7 Archive the Delta — f7d1b19c
- [x] Gate fix: stop dropping the unmigrated test database, whose DROP took 20 s under parallel load and timed the test out — a14bc465
- [x] Post-review fix: Ctrl+C at an echoed prompt exits 130 through the same abort as the hidden prompt (spec E7) — 313fcf9f
- [x] Re-review fix: listen for SIGINT only in stages 3 and 4, so Ctrl+C still ends a hanging connection or the write — 215abece
- [x] Second review: Windows env letter case (setup now loads the files with `process.loadEnvFile`, as `next.config.ts` does); Ctrl+D after `y` at the confirmation aborts (E7); `--password-stdin` on a terminal lists the missing parameters first (E9); unknown parameters are never named; error labels through `safeErrorLabel`; a set `BETTER_AUTH_URL` is validated; the yearly Rate moves to the core (`yearlyRateFromMonthly`, `Money` with `Minor` names); one table of answer rules; the integration test uses the setup's own client factory (`scripts/setup-database.ts`); CODE_REVIEW.md lists the bootstrap exceptions. Found while verifying: under jiti the Prisma runtime crashed formatting its own errors (`TypeError` instead of the name and code, E2, E5); `scripts/setup.mjs` now loads it natively, and `entry.test.ts` runs the real entry — e1ad1c1c
