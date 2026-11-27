# Execution plan: a Member sees their own Transfer history (#18)

Source doc: .ai/specs/2026-11-26-member-panel-transfer-history.md
Issue: #18 (story), closed by this PR
Engine: om-auto-create-pr (steps: 5, --loop: no)

## Goal

Add „Historia wpłat” (`/me/payments`) to the Member panel: one row per Transfer settled for the signed-in Member, with the Transfer's date, the sum of the Member's own Allocations of it and the amount per dues year, never the Sender, the title or another Member's share. Link it from the panel navigation, add the "member sees history" E2E journey, and archive the Delta.

## Readiness

- The #17 spec's PR 2 merged (#54): `allocations`, `settleTransferAction` and `tests/integration/builders/allocations.ts` exist.
- The #21 spec's PR 1 (#55) and PR 2 (#60) merged: Playwright, `e2e/support/fixtures.ts` with `signIn` and `OPEN_MEMBERS_E2E_OTHER_MEMBER_ID`, `formatCalendarDate` in `src/features/dates/format.ts` and the surface helpers in `src/test-support/source-surface.ts`. So Step 2's move is already done and is skipped.
- The demo seed gives Ola one settled Transfer (20.01.2026: 2025 – 120 zł, 2026 – 60 zł); Ewa and Kuba have none.

## Scope

- `src/features/member-payments/queries.ts` (`getOwnPayments`), `components/payment-history.tsx`, `components/payment-history.test.tsx`, `surface.test.ts`; `tests/integration/member-payments.int.test.ts`.
- `src/app/(member)/me/payments/page.tsx`.
- `src/features/auth/panel-nav.ts` and its test.
- `e2e/member-sees-history.spec.ts`.
- The Delta archived into `.ai/specs/capabilities/member-panel.md`.

## Non-goals

From the spec's Out of scope:

- the Sender and title (Q2); a year status, partly paid mark or amount still due (Q3);
- unsettled Transfers that might be the Member's (R02);
- paging, filters, search, export, receipts (P3, N02); bank details;
- notifying a Member of a Settlement or deletion;
- the CSV-import step of the journey (#16); demo data changes (#21 owns Ola's seed, #25 the live scene);
- extracting the shared loading of a Member's dues (#22).

## Implementation Plan

### Phase 1: The history

1. Add `getOwnPayments` and `member-payments.int.test.ts`. **Exit:** `npm run check`, `npm run test:integration`.
2. Add `PaymentHistory` with `payment-history.test.tsx`, the `/me/payments` page and `member-payments/surface.test.ts` (the helpers are already shared). **Exit:** `npm run check`, `npm run build`.
3. Characterize: confirm `panel-nav.test.ts` is green on today's list (the `Frozen by:` test). Change: add `/me/payments` and „Historia wpłat” to `panelNavItems` and update the test to the MODIFIED scenarios. **Exit:** `npm run check`, `npm run build`.

### Phase 2: Journey, archive and QA

4. Add `e2e/member-sees-history.spec.ts`. **Exit:** `npm run build && npm run test:e2e` green, twice in a row.
5. Archive the Delta into `.ai/specs/capabilities/member-panel.md` (four ADDED requirements, „Member panel navigation” replaced, this spec as a source). Run `npm run check`, `npm run build`, `npm run test:integration`, `npm run test:e2e`, then M1–M4 with screenshots and the tested SHA in the PR. **Exit:** all green.

## Risks

- **Data scoping (risk-high).** The first Member-facing view of financial data. The query takes only `ctx`, filters by Organization, Member and account, and never selects the Transfer's amount, Sender or title (surface test). Integration tests include an asymmetric shared Transfer and a same-numbered Member in another Organization.
- **Currency.** The core supports PLN only, so an Allocation stored in another currency throws its code (`currency.unsupported`), as the card does; no amount reaches the log.
- **E2E order.** The journey settles Kuba's 2026 and Ola's 2027 only, so neither date `member-sees-card.spec.ts` checks moves, whatever order the files run in.

## Progress

PR: #63

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: The history

- [x] 1.1 Add getOwnPayments and its integration test — 37859e79
- [x] 1.2 Add the PaymentHistory component, the /me/payments page and the surface test — a99ba75e
- [x] 1.3 Add „Historia wpłat” to the panel navigation — d1cd5657

### Phase 2: Journey, archive and QA

- [x] 2.1 Add the member-sees-history E2E journey — f64bd2e5
- [x] 2.2 Archive the Delta and run the full checks and manual QA — b852434e

Manual QA M1–M4 passed on b852434e (built standalone server, throwaway PostgreSQL with the demo seed via the E2E harness, screenshots on the PR).

Review fix (`om-auto-review-pr`, one nit): f7b3a7d3
