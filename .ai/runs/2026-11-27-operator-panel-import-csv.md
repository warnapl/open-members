# Execution plan: an Operator imports a bank CSV export

Source doc: .ai/specs/2026-11-25-operator-panel-import-csv.md
Issue: #16 (story), closed by this PR
Upstream: #15 (PR #44), #17 (PRs #51, #54) and #19 (PR #59) merged on `main`
Status: complete

## Goal

Implement the approved import-csv spec (revision 2): an Operator uploads a bank CSV export at `/operator/transfers/import`, sees the rows that can become Transfers with possible duplicates marked and left-out rows counted per reason, ticks rows and imports them as unsettled Transfers in one transaction, then lands on the register with „Zaimportowano N przelewów.”.

## Scope

The spec's Implementation Plan, steps 0–10:

- `papaparse` 5.7.1 and `@types/papaparse` 5.5.2 (approved, Q7) and their ADR-0001 entry;
- core `transferMatchKey()` (Q2);
- `formInput` file fields; the bank format, `readBankExport`, `mapExportRow`, the left-out summary and `buildImportPreview`;
- `previewTransferImportAction`, `importTransfersAction`, `listTransferMatchKeys`, registry entries (`ActionInput` widened to files, `expectResult`);
- `TransferImport` client component and the import page;
- the register's „Importuj z pliku CSV” link and the `?imported=N` notice (MODIFIED requirement);
- the engineering-standards amendment, BACKWARD_COMPATIBILITY.md page list, and the Delta archive into `capabilities/transfers.md`.

## Non-goals

From the spec's Out of scope: automatic skipping or merging of duplicates (D28); automatic bank processing (N04); showing which rows were left out (D30); editing rows during the import; marking imported rows in the register or a batch id (Q5); settling during the import; column mapping or other banks' layouts (D19); deciding whether a row is dues (D26); undo of an import; other currencies (D31). No schema change.

## Readiness gate

#17 and #19 are merged (`main` at `b6d92f81`), so Phases 1–6 run in one go and the PR does not wait in draft for #19 (Q8 satisfied). Checked against `main`: `checkTransfer`, `createTransferInputSchema`, `TRANSFER_FIELDS` (`schemas.ts`); `parseAmountText`, `toMinorUnits`, `MAX_MINOR_UNITS` as a `bigint` (`money/amount.ts`); `organizationCurrency`, `listTransfers`, `TransferPage`, `registerPosition` (`queries.ts`); `todayInWarsaw`, `calendarDateToDb`, `calendarDateFromDb` (`dates.ts`); `parseTransfersPageParams` with `saved`, `settled`, `corrected`, `deleted`; `TRANSFERS_PATH` and the #17/#19 hrefs (`routes.ts`); `formInput(fields, schema)` without options; `safeErrorLabel` in `src/server/safe-error.ts`; `ActionInput = Record<string, string>` and no `expectResult` in the registry; `newTransfer(input, today)`.

One difference, recorded under the spec's rule for differences (it changes no decision): the transfers actions' error messages live in `features/transfers/messages.ts` (`transferActionErrorMessage`), not in `features/forms/action-error-message.ts`. The import's codes get their own `import/messages.ts` beside its actions, which keeps the shared files untouched.

## Implementation Plan

### Phase 1: Dependency and core

1. Add `papaparse` and `@types/papaparse` with exact versions to `apps/web`, and the ADR-0001 entry.
2. Add `packages/core/src/transfer-match.ts` with its table-driven test and exports.

### Phase 2: Reading the export

3. Extend `formInput` with `fileFields`, with tests.
4. Add the bank format, `readBankExport`, `mapExportRow`, `left-out-summary` and `buildImportPreview` with unit tests and synthetic fixtures.

### Phase 3: Actions and query

5. Add both actions (preview with an empty key set), routes, schemas and messages; widen `ActionInput`, add `expectResult`, register both actions; integration tests.
6. Add `listTransferMatchKeys`, register it, use it for the marks; extend the integration tests.

### Phase 4: Import page

7. Add `TransferImport` with render tests and the import page.

### Phase 5: Register

8. Characterize: rerun #19's register tests green, unchanged.
9. Add the import link, the `imported` parameter and notice; update the register tests.

### Phase 6: Docs, archive and QA

10. Standards amendment, BACKWARD_COMPATIBILITY.md, Delta archive; full gate and integration tests. Manual QA M1–M4 runs after the PR is ready; its evidence goes on the PR.

## Risks

- A new runtime dependency parsing Operator-supplied files on the server (limits: 1 MB, 1000 operations, array mode).
- The Sender cut rests on the bank's `|` separator (E1).
- `TextDecoder("windows-1250")` needs full ICU: Node ships it; the Cloudflare Workers demo runtime is not verified here.
- Three stories have changed `transfer-register.tsx` and `page-params.ts`; this PR builds on their merged code.

## Progress

PR: #65

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Dependency and core

- [x] 1.1 papaparse dependency and ADR-0001 entry — f95a9799
- [x] 1.2 Core transferMatchKey — 3633ed29

### Phase 2: Reading the export

- [x] 2.1 formInput file fields — d3496d1f
- [x] 2.2 Bank format, readBankExport, mapExportRow, left-out summary, buildImportPreview — 43b46e2c

### Phase 3: Actions and query

- [x] 3.1 Preview and import actions, schemas, messages, routes, registry — bcd19f22
- [x] 3.2 listTransferMatchKeys and the duplicate marks — bcd19f22 (landed with 3.1)

### Phase 4: Import page

- [x] 4.1 TransferImport component and the import page — 3556512b

### Phase 5: Register

- [x] 5.1 Characterize the register — 3556512b (#19's tests green, unchanged)
- [x] 5.2 Import link and the imported notice — cbc902e9

### Phase 6: Docs, archive and QA

- [x] 6.1 Standards amendment, BACKWARD_COMPATIBILITY.md, Delta archive, full gate — 90ee4f2e
