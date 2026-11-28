# Execution plan: the full demo club and the scene end to end (#25, PR 1)

Source doc: .ai/specs/2026-11-28-demo-self-host.md
Issue: #25 (story), referenced; PR 2 (the hosted-demo seed step) follows
Engine: om-auto-create-pr (steps: 8, --loop: no)

## Goal

`npm run db:seed` creates Klub Gumowej Kaczki with 64 fictional Members and a settled 2021–2026 history, the repository ships the club's demo bank export, and one E2E journey plays the scene: Ola imports the 240 zł Transfer, settles it as 120 zł for Ewa and 120 zł for Kuba with the offered rows, and each sees only their own 120 zł.

## Scope

- `apps/web/prisma/demo-data.ts` (new): the 64-Member roster and the history, static and deterministic.
- `apps/web/prisma/demo-seed.ts`, `seed.ts`: Members #3–#64 under create-or-verify; the history into an empty register through the core's `settleTransfer`, batched, UUID v7 ids, 60 s timeout; `history` in the result and the output line; `seed.invalid_history`.
- `apps/web/vitest.config.ts`: `prisma/**/*.test.ts`; unit test `prisma/demo-data.test.ts`.
- `apps/web/prisma/demo/wyciag-klub-gumowej-kaczki-2026-11.csv` (new) and `tests/integration/demo-export.int.test.ts`.
- `tests/integration/seed.int.test.ts`: the new counts, Members, history and conflicts.
- E2E: `member-sees-history.spec.ts` rewritten as the scene; `settle-transfer.spec.ts` and header comments of `member-sees-card.spec.ts`.
- Docs: `docs/demo.md` (new), `docs/development.md`, `README.md`, `.env.example`, `docs/cloudflare-demo.md` link only; Delta archived into `.ai/specs/capabilities/demo.md`.

## Non-goals

- Phase 3 / Step 8: the Cloudflare workflow `seed` input and the Cloudflare guide's reset (spec PR 2).
- Any change under `apps/web/src/`, the schema or a migration.
- The Docker image and the self-hosting compose file (ADR-0001 Distribution).

## Implementation Plan

### Phase 1: the club

1. Roster and history data, `prisma/**/*.test.ts` in the web Vitest config, `demo-data.test.ts`.
2. Seed the added Members (#3–#64) with the `number` conflict; integration tests.
3. Seed the history into an empty register; `history: created | skipped`; `seed.invalid_history`; integration tests; record the local run time.
4. `settle-transfer.spec.ts`: drop the „#0003” check (Ola's name check stays).

### Phase 2: the scene

5. The demo export and `demo-export.int.test.ts`.
6. The scene journey in `member-sees-history.spec.ts`; Kuba's offer fixed at 2026 in `settle-transfer.spec.ts`; header comments.
7. The guides: `docs/demo.md`, development guide, README, `.env.example` and `demo-seed.ts` wording.

### Wrap-up

8. Archive the Delta into `.ai/specs/capabilities/demo.md`.

## Risks

- Seed size makes `seed.int.test.ts` and the E2E global setup slower; batched inserts keep it short.
- The E2E database is shared by the journeys; the scene deletes its Transfer again, and an `afterAll` cleans up if it did not (E11).
- The import refuses rows dated after today; the export's dates are fixed in November 2026.

## Notes

- Steps 1.2 and 1.3 share their code commit with 1.1 (`settleDemoHistory`, used by the unit test, lives in `demo-seed.ts`); their integration tests and the CLI output landed in 54174f0e.
- The history is 180 Transfers and 184 Allocations. A fresh seed takes about 0.3 s against the Testcontainers database (`runDemoSeed`, password hashing included); the CLI takes about 0.55 s per run, including process start.
- The hosted reset in `docs/demo.md` points to the Cloudflare guide as it stands; the workflow's `seed` input comes with PR 2 (Step 8 of the spec).

## Progress

PR: #83

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: the club

- [x] 1.1 Roster and history data with unit test — b2392354
- [x] 1.2 Seed the added Members — b2392354, 54174f0e
- [x] 1.3 Seed the history — b2392354, 54174f0e
- [x] 1.4 E2E stays green with the bigger club — 9c3c8200

### Phase 2: the scene

- [x] 2.1 The demo export — a1c44776
- [x] 2.2 The scene journey — 36210d91
- [x] 2.3 The guides — 248c13d4

### Phase 3: wrap-up

- [x] 3.1 Archive the Delta — 5496781c
