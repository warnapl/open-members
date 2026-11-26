# Checkpoint 1 — Steps 2.1..4.2

**Time:** 2026-11-26T19:49:02Z
**Steps:** 2.1, 3.1, 4.1, 4.1-fix, 4.2 (`fc956e3`..`89c4a7c`)
**Touched areas:** register query and component, page params, routes, Prisma schema and migration `add_allocations_and_dues`, demo seed, integration builders, `save-transfer.ts`.

| Check                                                    | Result | Notes                                                                                                                                                          |
| -------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check` (format, lint, typecheck, unit, scripts) | pass   | 28 files, 484 tests                                                                                                                                            |
| `npm run test:integration` (full suite, Testcontainers)  | pass   | 15 files, 265 passed, 2 skipped (pre-existing skips)                                                                                                           |
| Browser UI check of the register                         | skip   | Register change is covered by render tests; screenshots are M1–M6 at the final gate, against a QA database so the shared dev database is not migrated mid-run. |

## Notes

- Step 4.1 was committed with a failing authorization-matrix probe (the register DTO gained `settledId`); fixed forward as `4.1-fix` (`d1512c4`). Every later Step runs both suites with exit codes checked before committing.
