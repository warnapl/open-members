# Execution plan — settle-transfer

Source spec: .ai/specs/2026-11-26-settlement-settle-transfer.md (Approved, revision 2)
Scope: PR 2 only — spec Phases 2–6, spec steps 4–9 (#17, #23). PR 1 (#20, core) merged as `f803c483`.
Branch: feat/settle-transfer
Engine: om-auto-create-pr-loop (steps: 13, --loop: yes)
Claim-Run: 4dfd6560-48b2-46dd-b260-f5d31227d559

## Tasks

> Authoritative status table. `Status` is one of `todo` or `done`. On landing a Step, flip `Status` to `done` and fill the `Commit` column with the short SHA. The first row whose `Status` is not `done` is the resume point for `om-auto-continue-pr-loop`. Step ids and `Exec` cells are immutable once the plan is committed — per-Step commits touch only `Status` and `Commit`.

| Phase | Step           | Title                                                                      | Exec    | Status | Commit  |
| ----- | -------------- | -------------------------------------------------------------------------- | ------- | ------ | ------- |
| 2     | 2.1            | Pin today's register: every row unsettled, no „Rozlicz”, unsettled = total | inline  | done   | fc956e3 |
| 3     | 3.1            | Add allocations, dues_rates and dues start date with seed and builders     | inline  | done   | 6114c65 |
| 4     | 4.1            | Derive settled state from Allocations; „Rozlicz” link and settled notice   | inline  | done   | fdc8c42 |
| 4     | 4.1-fix        | Add settledId to the authorization matrix's register probe                 | inline  | done   | d1512c4 |
| 4     | 4.2            | Move the Transfer check and insert into save-transfer.ts                   | inline  | done   | 89c4a7c |
| 4     | 4.3            | Add settlement input schema and error messages                             | inline  | done   | 84977b8 |
| 4     | 4.4            | Add getSettleForm query                                                    | inline  | done   | d336549 |
| 4     | 4.5            | Add settleTransferAction with the locked atomic save                       | inline  | done   | f3f13a9 |
| 4     | 4.6            | Add createTransferAndSettleAction                                          | inline  | done   | 5b7b09c |
| 5     | 5.1            | Add the SettleTransferForm client component                                | inline  | done   | 2e1f85d |
| 5     | 5.2            | Add the settle page with the settled view                                  | inline  | done   | 607e233 |
| 5     | 5.3            | Add „Zapisz i rozlicz” to the add form                                     | inline  | done   | bdb1407 |
| 6     | 6.1            | Apply the approved standards amendments and the glossary term              | group:A | done   | ee03326 |
| 6     | 6.2            | Archive the Delta into the settlement and transfers capabilities           | group:A | done   | 5a2b05f |
| 6     | 4.1-ds-fix     | Keep the register's hidden link text inside its scroll box                 | inline  | done   | 82adcdb |
| 5     | 5.1-review-fix | Keep the settle form reducer pure and clear errors only on edits           | inline  | done   | 0c461a0 |
| 3     | 3.1-review-fix | Give allocations and dues_rates the standard keys and UUID v7 backfill     | inline  | done   | 956fd6c |
| 4     | 4.5-review-fix | Report amount conversion errors together with the rule failures            | inline  | done   | ae14d9e |
| 5     | 5.1-ds-fix     | Match native controls to the dark theme (color-scheme)                     | inline  | done   | (next)  |

## Goal

An Operator can settle an unsettled Transfer — from „Rozlicz” in the register or „Zapisz i rozlicz” on the add form — by splitting its whole amount into Allocations per Member and dues year, saved atomically under the core's Settlement rules, after which the register shows it „Rozliczony”.

## Scope

- Migration `add_allocations_and_dues`: `allocations` (with `rate_minor`), `dues_rates`, `member_profiles.dues_start_date`, CHECKs and backfills; demo seed; test builders.
- `listTransfers`: `settled` / `unsettledTotal` from Allocations, `settledId`; register „Rozlicz” link and settled notice.
- `save-transfer.ts` extraction; `features/settlement` schemas, messages, `getSettleForm`, `settleTransferAction`; `createTransferAndSettleAction`; routes; operator registry entries.
- Settle page, `SettleTransferForm`, settled view; „Zapisz i rozlicz”.
- Standards amendments, glossary term, Delta archived into capabilities.
- Manual QA M1–M6 with screenshots on the PR (final gate).

## Non-goals

- Anything in PR 1's core API (merged). A core API change would be a spec revision — stop and ask instead.
- #24 (offering oldest unpaid year), #19 (deleting/correcting), #18/#21/#22 (history, card, members list), Ola's demo Settlement (#21 PR 2, per the member-panel-card spec's supersede line), a Rate screen, R07, pro-rating.
- Search in the picker, multi-Transfer settlement.

## Implementation Plan

### Phase 2: Characterize (spec step 4)

#### 2.1 Pin today's register: every row unsettled, no „Rozlicz”, unsettled = total

- `list-transfers.int.test.ts`: every row `settled: false`, `unsettledTotal === total`.
- `transfer-register.test.tsx`: every row „Nierozliczony”, no „Rozlicz” link.
- Exit: `npm run check`, `npm run test:integration`.

### Phase 3: Data (spec step 5, #23)

#### 3.1 Add allocations, dues_rates and dues start date with seed and builders

- Prisma models `Allocation`, `DuesRate`; `MemberProfile.duesStartDate`; relations.
- Migration with hand-written CHECKs and backfills (spec Data Model).
- Demo seed: Rate 12000 from 2025-01-01; Ewa/Kuba start 2026, Ola 2025; new rows only.
- Builders: `buildOrganization` default Rate row (opt-out), `buildMemberProfile` `duesStartDate`, `builders/dues-rates.ts`, `builders/allocations.ts`.
- `migrations.int.test.ts`: every new CHECK and composite FK refused; backfills.
- Exit: `npm run check`, `npm run test:integration`.

### Phase 4: Register and save (spec steps 6–7, #23 and #17)

#### 4.1 Derive settled state from Allocations; „Rozlicz” link and settled notice

- `listTransfers`: `settled` = has Allocations, `unsettledTotal` = count with none; `settledId` like `savedId` (saved wins).
- Register: „Rozlicz” link (visually hidden date + amount suffix) on unsettled rows; `?settled=` notice and „Właśnie rozliczony” mark; page parses `settled`.
- Update Phase 2 tests to the MODIFIED scenarios.

#### 4.2 Move the Transfer check and insert into save-transfer.ts

- Private `insertTransfer(ctx, fields)` used by `createTransferAction`; no behaviour change; existing tests green.

#### 4.3 Add settlement input schema and error messages

- `features/settlement/schemas.ts`: `{ transferId, version, allocations JSON }` with ≤100 rows, parse guard, `parseAmountText`.
- Polish messages `Record` over core `SettlementErrorCode` + action codes; unit tests.

#### 4.4 Add getSettleForm query

- `features/settlement/queries.ts`: unsettled/settled shapes, one read transaction, org-scoped; registry entry; `settle-form.int.test.ts`.

#### 4.5 Add settleTransferAction with the locked atomic save

- Claim via `updateMany` version bump, `FOR UPDATE` Member lock in id order, read, `settleTransfer`, `createMany`; safe failure logging; redirect `?settled=`.
- Routes `settleHref`, `transferSettledHref`; registry entry with cross-org/missing inputs; `settle-transfer.int.test.ts` (demo scene, R03/R06/R09, forced failure, rule failure, stale/settled/foreign, Member of B, concurrent race, rate_minor, logs).

#### 4.6 Add createTransferAndSettleAction

- Shares `insertTransfer`; redirects to `settleHref(id, "new")`; registry entry; tests in `create-transfer.int.test.ts` and `settle-transfer.int.test.ts`.

### Phase 5: Screen (spec step 8, #17)

#### 5.1 Add the SettleTransferForm client component

- Picker, Member blocks, rows, `spreadExcess` on blur/year change with status announcement, notes, totals, errors, „Rozlicz później”; `settle-transfer-form.test.tsx`.

#### 5.2 Add the settle page with the settled view

- `(operator)/operator/transfers/[transferId]/settle/page.tsx`: guard in Suspense, UUID param, `getSettleForm`, `from=new` notice, Transfer details, settled Allocations table; render tests.

#### 5.3 Add „Zapisz i rozlicz” to the add form

- Second submit with `formAction`, both disabled while either pending; tests.

### Phase 6: Docs, archive and QA (spec step 9)

#### 6.1 Apply the approved standards amendments and the glossary term

- Three engineering-standards sentences; brief glossary „Dues start date”.

#### 6.2 Archive the Delta into the settlement and transfers capabilities

- `.ai/specs/capabilities/settlement.md` (new); `capabilities/transfers.md` register requirement replaced, source added.

Final gate (not a Step): full `validation.commands`, `npm run test:integration`, M1–M6 manual QA with screenshots and tested SHA on the PR.

## Risks

- Money and schema (risk-high): mitigated by core rules, locked transaction, composite keys, integration tests.
- Concurrency test (`Promise.all` race) may be timing-sensitive; rely on `FOR UPDATE` ordering.
- Shared PostgreSQL container with other worktrees: integration tests use Testcontainers; dev DB migration only adds tables.
- Next.js version differs from training data: read `node_modules/next/dist/docs/` before page/form work.

## External References

- None (`--skill-url` not passed).
