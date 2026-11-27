# Execution plan: the settle form offers the oldest unpaid year first (#24)

Source doc: .ai/specs/2026-11-27-settlement-oldest-year-first.md
Issue: #24 (story), closed by this PR
Spec PR: #58 (merged, design-only)
Engine: om-auto-create-pr (steps: 7, --loop: no)

## Goal

When an Operator adds a Member on the settle screen, the form fills in one row with the Member's oldest unpaid dues year and what it still owes, capped at the Transfer's unassigned remainder (R04). „Dodaj rok” fills in the next year after the block's latest row that still owes something (R05). Each Member block gets a „Zmień członka” selector that swaps its Member and offers again. A row's year list disables the years the block's other rows already hold (owner amendment Q5).

## Readiness

- #17 merged (`34ee9736`): `duesLedger`, `spreadExcess`, the settle form, `settleTransfer` with `settlement.duplicate_year`.
- The spec is approved (2026-11-27) and merged through #58.

## Owner amendment (Q5)

The run request carried the owner's note (Damian Tarnacki, 2026-11-27): _"when adding new year when settling transfer perhaps it's good to disable already selected option so we can't do 2x the same year"_. Today a second row of one Member for the same year is only refused on save (`settlement.duplicate_year`, P07). The spec kept "the year list as #17 shipped it" as an unopposed default, not an owner answer, so this note settles it the other way. It is recorded in the spec as Q5 and in its Delta (a scenario on the MODIFIED requirement), and built in Step 3.3. The server's check stays: the UI change only prevents the mistake earlier.

## Scope

- Core: `packages/core/src/allocation-offer.ts` (`offerAllocation`) and `allocation-offer.test.ts`; export from `index.ts`.
- App: `settle-form-state.ts` (`MemberBlock.key`, `unassigned`, `offeredRow`, offers on `addMember`/`addRow`, `changeMember`, per-row `yearOptions`), `settle-transfer-form.tsx` (block key, „Zmień członka” selector), `settle-transfer-form.test.tsx`.
- E2E: `apps/web/e2e/settle-transfer.spec.ts`.
- Docs: Q5 in the spec; the Delta archived into `.ai/specs/capabilities/settlement.md`.

## Non-goals

From the spec's Out of scope: a suggested Member from the title or Sender (D15); search (D17, N02); re-offering after removals or edits; any change to the save, `settleTransfer`, `getSettleForm`, error codes, routes or schema; resignations; pro-rated first years; Rate changes and R07. Q5 changes the year list only; the reducer still accepts any year (the server decides).

## Implementation Plan

### Phase 1: Core

1. Add `offerAllocation` with table-driven tests; export it; record branch coverage (≥ 90%; measured 100% lines and branches with `node --experimental-test-coverage` through a scratch `vitest` shim, since `@vitest/coverage-v8` is not installed and a new dependency needs approval). **Exit:** `npm run check`.

### Phase 2: Characterize

2. Pin today's behaviour the story changes: one empty row on „Dodaj członka”, an empty row on „Dodaj rok”, no Member selector in a block, and a year list that does not disable a year another row holds. Commit alone. **Exit:** `npm run check`.

### Phase 3: Offer

3. Give `MemberBlock` a `key`, add `unassigned` and `offeredRow`, offer on `addMember` and `addRow` with their announcements; update the Phase 2 tests. **Exit:** `npm run check`.
4. Add `changeMember` and the block's „Zmień członka” selector. **Exit:** `npm run check`, `npm run build`.
5. Q5: record it in the spec and its Delta; a row's year list disables years the block's other rows hold, as „– już wybrany”. **Exit:** `npm run check`.

### Phase 4: Journeys, archive and QA

6. Update and extend `apps/web/e2e/settle-transfer.spec.ts`. **Exit:** `npm run build`, `npm run test:e2e`.
7. Archive the Delta into `.ai/specs/capabilities/settlement.md`; remove the `Q4 … #24` comment; run the full gate, then M1–M3 with screenshots on the PR. **Exit:** all green.

## Risks

- **Money (risk-medium).** The offer only fills form fields in the browser; the server re-checks every row with `settleTransfer` in its locked transaction, so a stale or wrong offer is refused like a typed one.
- **Swapping discards rows (spec Q3).** Accepted by the owner.
- **Q5 hides a choice.** A year held by another row is disabled, not removed, and labelled, so the Operator sees why; removing the other row re-enables it.

## Progress

PR: #78

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Core

- [x] 1.1 Add offerAllocation with table-driven tests — 5969e013

### Phase 2: Characterize

- [x] 2.1 Pin today's empty rows, no Member selector and year list — 27444ccd

### Phase 3: Offer

- [x] 3.1 Offer on addMember and addRow — 41b913e1, 51004e91
- [x] 3.2 Add changeMember and the Zmień członka selector — 9649d2b8
- [x] 3.3 Disable years the block's other rows hold (Q5) — b5bc6c18

### Phase 4: Journeys, archive and QA

- [x] 4.1 Update and extend the settle E2E journeys — d24f83e7
- [x] 4.2 Archive the Delta, full gate and manual QA — 3f980332, 119ff5cf (review fix); QA evidence on the PR

## Notes

- **E2E deviates from the spec's Verification plan in two facts, not in intent.** The spec expects Ola (seed) to have nothing paid and be offered 2025; the demo seed pays her 2025 and 60 zł of 2026, so she is offered 2026 – 60,00 zł (the partly paid case). And `member-sees-history.spec.ts` settles Kuba's 2026 on the shared E2E database before this file runs, so the journey asserts Kuba's offer is his oldest owing year rather than hard-coding 2026. M2 in the spec has the same Ola premise; manual QA uses her real seed state.
- **Characterization (Phase 2)** pinned the empty rows, the missing block selector and the un-disabled held year; Steps 3.1–3.3 then flipped those tests to the new scenarios.
