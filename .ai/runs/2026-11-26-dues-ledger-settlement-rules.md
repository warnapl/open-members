# Execution plan: dues ledger and Settlement rules in the core

Source doc: .ai/specs/2026-11-26-settlement-settle-transfer.md (revision 2, approved 2026-11-26)
Issue: #20 (task of story #17), closed by this PR
Status: complete

## Goal

Ship PR 1 of the settle-transfer spec (Q1): the pure dues rules in `packages/core` (dues years, the Rate schedule, the dues ledger with the paid-through date and the R09 spread, and the Settlement rules), so PR 2 and the #21, #22 and #24 specs can build on a merged core API.

## Scope

The spec's Implementation Plan, Phase 1, steps 1–3, and section 1 "Core" of the Proposed Solution:

- `packages/core/src/dues-year.ts` and `rate-schedule.ts` with tests;
- `packages/core/src/dues-ledger.ts` (`duesLedger`, `spreadExcess`) with table-driven tests;
- `packages/core/src/settlement.ts` (`settleTransfer`) with tests; the section 1 names exported from `index.ts`; branch coverage of `dues-ledger.ts` and `settlement.ts` (≥ 90%) recorded in the PR.

## Non-goals

Everything in the spec's PR 2 (#17, #23): the migration, `allocations` and `dues_rates`, `member_profiles.dues_start_date`, the seed and builders, queries, actions, pages and the settle form; the standards and glossary amendments (PR 2); the R07 Rate-change rule; the oldest-unpaid-year offer (#24). No change to existing core exports.

## Implementation Plan

### Phase 1: Core (#20)

1. `dues-year.ts` (`DuesYear`, `duesYearFromNumber`, `duesYearOf`, `lastDayOfDuesYear`, `lastAllocatableYear`) and `rate-schedule.ts` (`rateSchedule` with several steps, every `RateScheduleError`) with tests.
2. `dues-ledger.ts` (`duesLedger`, `spreadExcess`) with table-driven tests for R01, R03–R06 and R09, the brief's examples and a mid-year start date.
3. `settlement.ts` (`settleTransfer`) with tests for every error code, the demo scene and the two-Organization rejection; export the section 1 names from `index.ts`; measure branch coverage.

Each step exits on `npm run check`; the gate (step 8 of the skill) also runs `npm run build`. No integration tests: nothing here touches the schema, queries, guards or actions.

## Decisions made during the run

- **`spreadExcess` returns the Member's rows in year order.** The spec fixes the signature but not the order of `rows`. It returns every pending row (topped up where the excess went), the capped row, and one new row per year that received excess and had no pending row, sorted by year (stable, so repeated years keep their input order). The form in PR 2 shows a Member's rows oldest first. A row capped to nothing stays in `rows` with a zero amount; saving refuses it (P07).
- **`settleTransfer` reports a Member's ledger currency error on that Member's rows** as `settlement.currency_mismatch` with the row index: an existing Allocation in another currency than the schedule's makes that Member's dues unreadable.
- **Branch coverage is measured with Node's built-in test coverage** (`node --experimental-test-coverage`, with a scratch adapter mapping the `vitest` API onto `node:test`), not a new dependency: adding `@vitest/coverage-v8` needs the owner's approval (AGENTS.md). Result: `dues-ledger.ts` 100%, `settlement.ts` 100%, `dues-year.ts` 100%, `rate-schedule.ts` 96% branches.

## Risks

- Money rules (risk-high): a wrong cap or sum makes a Member look paid or unpaid. Mitigation: table-driven tests of every rule and error code, ≥ 90% branch coverage, and PR 2's server re-check inside a locked transaction.
- The API is unused until PR 2; a change to it later is a spec revision (spec, Dependencies).

## Progress

PR: #51

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Core (#20)

- [x] 1.1 Add dues-year.ts and rate-schedule.ts with tests — d8d934ee
- [x] 1.2 Add dues-ledger.ts (duesLedger, spreadExcess) with tests — ebca38be
- [x] 1.3 Add settlement.ts (settleTransfer) with tests, export from index.ts, record coverage — 1578aae7
- [x] Post-review fix: descriptive names for spread entries in `spreadExcess` — f4df8376
