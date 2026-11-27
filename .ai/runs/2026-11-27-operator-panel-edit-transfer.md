# Execution plan: an Operator corrects or deletes a Transfer

Source doc: .ai/specs/2026-11-26-operator-panel-edit-transfer.md
Issue: #19 (story), closed by this PR
Upstream: #17 merged (PR #51, core dues ledger; PR #54, allocations, dues_rates and the settle screen)
Status: complete

## Goal

Implement the approved edit-transfer spec (revision 1): an Operator corrects an unsettled Transfer at `/operator/transfers/[transferId]/edit` and deletes any Transfer from a confirmation page at `/operator/transfers/[transferId]/delete`, which for a settled Transfer lists the Allocations that go and each affected Member's paid-through date before and after. Every write is checked against the Transfer's `version` in one Organization-scoped transaction.

## Scope

The spec's Implementation Plan, steps 1–7:

- characterization of today's register links and notices;
- schemas: `transferFieldsShape`, `correctTransferInputSchema`, `deleteTransferInputSchema`, the new error codes and messages (one `transfer.not_found` message shared with the settlement feature);
- queries and actions: `getTransferForEdit`, `getTransferDeletion`, `correctTransferAction`, `deleteTransferAction`, `registerPosition`, `correctedId` in `listTransfers` and the page-params parser, `deleted=1`; registry entries;
- UI: `AddTransferFormView` props, `CorrectTransferForm`, `DeleteTransferForm`, the edit and delete pages, „Działania” with „Popraw” and „Usuń” in the register, the corrected and deleted notices;
- docs: the route-table and BACKWARD_COMPATIBILITY.md amendments, and the Delta archive into `capabilities/transfers.md` and `capabilities/settlement.md`.

## Non-goals

From the spec's Out of scope: correcting a settled Transfer or editing its Allocations (D03); a „wprowadź ponownie” shortcut; soft delete, undo, a deletion log or a "not dues" status (D26); bulk delete; notifying Members (P7); duplicate detection on correction; R07; any schema, migration or core change.

## Readiness gate

#17's PR 2 is on `main` (`34ee9736`, PR #54). Checked against `main` at `fb73f904`: `allocations` with a `RESTRICT` foreign key to `transfers`; `settled` and `unsettledTotal` derived from Allocations in `listTransfers`; „Rozlicz” on unsettled rows; `?settled=`; the Settlement claims the Transfer by bumping `version`; `transfer.not_found` with „Nie ma takiego przelewu w rejestrze.” in `features/settlement/messages.ts`; `duesLedger`, `rateSchedule` and the dues types exported from the core. No interface differs from the spec, so no revision is needed.

## Implementation Plan

### Phase 1: Characterize

1. Pin today's register links: a settled row has no link, an unsettled row has „Rozlicz” only, and no `?corrected=` or `?deleted=` notice exists, in `transfer-register.test.tsx` and `list-transfers.int.test.ts`. Commit alone.

### Phase 2: Correction

2. Extract `transferFieldsShape`; add `correctTransferInputSchema` and `deleteTransferInputSchema` with tests; add the new error codes and messages.
3. Add `getTransferForEdit` and `correctTransferAction`, the routes, and `correctedId` in `listTransfers` and the page-params parser. Register both operations; add `correct-transfer.int.test.ts`.
4. Give `AddTransferFormView` initial values, hidden fields, a submit label and extra links; add `CorrectTransferForm` and the edit page with render tests; add „Popraw” and the corrected notice to the register, updating the Phase 1 tests.

### Phase 3: Deletion

5. Extract `registerPosition`; add `getTransferDeletion` and `deleteTransferAction`. Register both; add `delete-transfer.int.test.ts` and `transfer-deletion.int.test.ts`.
6. Add the deletion page and `DeleteTransferForm` with render tests; link it from the edit page and the `transfer.settled` message; add „Usuń”, the „Działania” column and the deleted notice to the register; finish updating the Phase 1 tests.

### Phase 4: Docs, archive and QA

7. Apply the route-table and BACKWARD_COMPATIBILITY.md amendments; archive the Delta into `.ai/specs/capabilities/transfers.md` and `settlement.md`; run the full gate and `npm run test:integration`. Manual QA M1–M6 runs after the PR is open; its evidence goes on the PR.

## Risks

- Irreversible deletion of money records: the `version` claim guards the Allocations the confirmation showed; the forced-failure test proves the rollback.
- The `RESTRICT` foreign key means a delete that forgot the Allocations fails loudly rather than orphaning them.
- `listTransfers` gains a third id mark; the spec notes a fourth should fold them into one parameter.
- #16's PR rebases on this story's register and page-params changes.

## Progress

PR: #59

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Characterize

- [x] 1.1 Pin today's register links and notices — 8a3220da

### Phase 2: Correction

- [x] 2.1 Shared field shape, correction and deletion schemas, error messages — 2906d644
- [x] 2.2 getTransferForEdit, correctTransferAction, routes, correctedId, registry — 8ef4d4b4
- [x] 2.3 Correction form, edit page, „Popraw” and the corrected notice — 556053f2

### Phase 3: Deletion

- [x] 3.1 registerPosition, getTransferDeletion, deleteTransferAction, registry — 32300073
- [x] 3.2 Deletion page and form, „Usuń”, „Działania” and the deleted notice — 4344d1c3

### Phase 4: Docs, archive and QA

- [x] 4.1 Route table, BACKWARD_COMPATIBILITY.md, Delta archive, full gate — e5a815fa
