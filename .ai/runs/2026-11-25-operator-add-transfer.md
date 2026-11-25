# Execution plan: an Operator adds a Transfer by hand

Source doc: .ai/specs/2026-11-24-operator-panel-add-transfer.md
Issue: #15 (story), closed by this PR
Upstream: #13 merged as 060bfe28 (PR #36)
Status: complete

## Goal

Implement the approved add-transfer spec (revision 4): an Operator types one incoming bank transfer (date, amount, Sender, title) at `/operator/transfers/new`, and after saving lands in the paginated register at `/operator/transfers` on the page that holds it, marked „Nowy” and shown as „Nierozliczony”, with „Nierozliczone: N” above the table.

## Scope

The spec's Implementation Plan, steps 0–7:

- the readiness gate;
- core: `currency.ts`, `calendar-date.ts`, `transfer.ts`, and the `moneyFromMinorUnits` rename;
- data: the `Transfer` model, `Organization.currency`, the `add_transfers_and_currency` migration with six `CHECK` constraints, a Transfer builder;
- input and formatting: `formInput`, `actionErrorMessage`, the amount parser and money formatter, `dates.ts`, `schemas.ts` with `checkTransfer`, `format.ts`, `safeErrorLabel`;
- action and query: `createTransferAction`, `listTransfers`, `organizationCurrency`, `transferSavedHref`; the registry's optional `successRedirect` with two negative fixtures;
- UI: the register, the add form, the two pages and the „Przelewy” link;
- docs: the remaining engineering-standards amendments and the Delta archive.

## Non-goals

From the spec's Out of scope: deriving "settled" from Allocations (#17, #23), correcting or deleting Transfers (#19), CSV import (#16), Settlement and Allocations, duplicate detection, search/filters/export, any field beyond date, amount, Sender and title, „Zapisz i rozlicz” and „Rozlicz” (#17), an audit column, demo seed Transfers (#25), choosing an Organization's currency, and any Member panel change.

## Readiness gate (step 0)

#13 merged on `main` as `060bfe28` (PR #36). Checked against `main` at `68e2de7a`:

- `operatorAction(name, schema, handler)`, `ActionResult` and the open `ActionErrorCode` in `apps/web/src/server/action-wrappers.ts`; its step 5 comment says `redirect()` propagates (E8).
- `ActionOperation` and `QueryOperation` in `tests/integration/authorization/operator-registry.ts`.
- `snapshotDatabase`, `expectScopedRead`, `expectScopedWrite` in `probes.ts`; `World` with `B_MARKER = "B-"` in `world.ts`.
- `redirectTarget()` in `tests/integration/support/next-request.ts`.

No interface differs from the spec.

## Implementation Plan

### Phase 1: Core

1. Add `currency.ts`, `calendar-date.ts` and `transfer.ts` to `packages/core/src`, rename `moneyFromGrosze` → `moneyFromMinorUnits` and `money.not_integer_grosze` → `money.not_integer_minor_units`, update `Money`'s docs and the core AGENTS.md money line, export from `index.ts`, with table-driven tests.

### Phase 2: Data

2. Add the `Transfer` model, `Organization.currency`, the `add_transfers_and_currency` migration with the six `CHECK`s, `tests/integration/builders/transfers.ts`, and the raw-insert constraint tests in `migrations.int.test.ts`. The existing rollback test drops `organizations`, so it first rolls back the new migration.

### Phase 3: Input and formatting

3. Add `features/forms/form-input.ts` and `features/forms/action-error-message.ts` with unit tests.
4. Add `features/money/amount.ts` and `format.ts`, `features/transfers/dates.ts`, `schemas.ts` (with `checkTransfer`) and `format.ts`, and `src/server/safe-error.ts`, with unit tests.

### Phase 4: Action and query

5. Add `routes.ts`, `actions.ts` and `queries.ts` in `features/transfers`; `successRedirect` in the registry and probes with two negative fixtures; B's Transfer ids in `organizationBIds()`; Transfers in the world; registry entries; `create-transfer.int.test.ts` and `list-transfers.int.test.ts`.

### Phase 5: UI

6. Add the register table, page navigation and add form with render tests, the page-parameter parser with its test, the two pages, and the „Przelewy” link on the Operator home.

### Phase 6: Docs and archive

7. Apply the remaining engineering-standards amendments (UI forms, safe error logging, core list), add the two page URLs to `BACKWARD_COMPATIBILITY.md` and the route table if missing, and archive the Delta into `.ai/specs/capabilities/transfers.md` (new) and `access.md`.

Manual QA M1–M6 runs after the PR is open, on the standalone server (spec, Verification plan); its evidence goes on the PR.

## Decisions made during the run

- **Core import suffix (owner, 2026-11-25):** the core imports its own files with a `.ts` suffix (`allowImportingTsExtensions`), because Turbopack does not map `.js` to `.ts` and this PR is the first runtime import of the core by the app.
- **Ended session in a form (owner, 2026-11-25):** M5 found that an ended session sends the browser to `/sign-in` instead of showing the form message. The owner accepted it for #15; follow-up #45.
- **UI layout** follows the F1 discovery prototype where the spec is silent; the spec decides wording (brief, D36).

## Risks

- The migration test's rollback of the older migration must first undo the new one, or `DROP TABLE organizations` fails on the `transfers` foreign key.
- The register streams inside `<Suspense>`, so guard redirects arrive as streamed redirects (spec accepts it; M4 checks the response holds no data).
- `Intl.NumberFormat("pl-PL")` grouping uses a NBSP; render tests match the exact output of the runtime's ICU.
- `todayInWarsaw()` depends on ICU time-zone data; Node ships full ICU.

## Progress

PR: #44

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Core

- [x] 1.1 Add currency, calendar date and Transfer rules to the core — d047ffec

### Phase 2: Data

- [x] 2.1 Add the transfers table and Organization currency — 5b85bf1d

### Phase 3: Input and formatting

- [x] 3.1 Add the formInput helper and action error messages — a24901c6
- [x] 3.2 Add amount parsing, formatting, dates and the transfer schema — e4f92d62

### Phase 4: Action and query

- [x] 4.1 Add createTransferAction and listTransfers with registry entries — 05bfd46f

### Phase 5: UI

- [x] 5.1 Add the register and add-transfer pages — d3d842af

### Phase 6: Docs and archive

- [x] 6.1 Amend the standards and archive the Delta — 39d3421a
