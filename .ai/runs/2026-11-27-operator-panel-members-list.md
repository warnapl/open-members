# Execution plan: an Operator sees each Member's paid dues years (#22)

Source doc: .ai/specs/2026-11-26-operator-panel-members-list.md
Issue: #22 (story), closed by this PR
Spec PR: #57 (merged, design-only)
Engine: om-auto-create-pr (steps: 5, --loop: no)

## Goal

Add „Członkowie” (`/operator/members`) to the Operator panel: every Member of the Organization, 50 per page, sorted by last name, first name and membership number, each one row with the number (`#0000`), the name and the fully paid dues years as text („Opłacone: 2021–2023, 2025”), plus a „Częściowo:” line for partly paid years with the amount still due. The years come from a new pure core summary over the #17 ledger; the shared dues loading is extracted from `getOwnCard`.

## Readiness

- The #17 spec's PR 1 (#51) and PR 2 (#54) merged: `duesLedger`, `rateSchedule`, `allocations`, `dues_rates`, `member_profiles.dues_start_date`.
- The #21 spec's PR 2 merged (#60): `getOwnCard` reads the three tables itself, and `formatMembershipNumber` exists in `src/features/members/membership-number.ts`; the settle picker's label (`member-label.ts`) already uses it. So Step 2 switches `getOwnCard` to the loader with no behaviour change, and Step 3 adds no `formatMembershipNumber`.
- The surface helpers are already in `src/test-support/source-surface.ts` (#21/#18).

## Scope

- Core: `packages/core/src/dues-summary.ts` (`summarizeDues`, `PaidYearRange`, `DuesSummary`) and its test; export from `index.ts`.
- App: `DbTransaction` exported from `src/server/db.ts`; `src/features/dues/queries.ts` (`loadMemberDues`); `getOwnCard` moved onto it; `src/features/paging/page-param.ts` (the register's schema, moved); `src/features/members/` `queries.ts` (`listMembers`, `MEMBERS_PAGE_SIZE`), `page-params.ts`, `routes.ts`, `format.ts`, `components/members-list.tsx`, `surface.test.ts`; `(operator)/operator/members/page.tsx`; the „Członkowie” link on the Operator panel home; the registry entry for `listMembers`.
- Tests: `dues-summary.test.ts`, `page-param.test.ts`, `members/page-params.test.ts`, `members/format.test.ts`, `members-list.test.tsx`, `members/surface.test.ts`; integration `member-dues.int.test.ts`, `list-members.int.test.ts`.
- The Delta archived into `.ai/specs/capabilities/members-list.md` (new).

## Non-goals

From the spec's Out of scope:

- search, filters, sorting options and export (N02, D17);
- a Member detail page or linked names;
- a paid-through column, arrears marker or highlighted current year (P3);
- contact details, account state;
- a notice on the Member's redirect (M09); an E2E journey (P8);
- R07 (Rate increases); a Polish ICU collation (E8, a follow-up);
- replacing the other local `Tx` aliases in transfers/settlement (only the new code uses `DbTransaction`).

## Implementation Plan

### Phase 1: Core

1. Add `summarizeDues` with table-driven tests; export it; record branch coverage (≥ 90%). **Exit:** `npm run check`.

### Phase 2: Data

2. Export `DbTransaction`; add `loadMemberDues` with `member-dues.int.test.ts`; switch `getOwnCard` to it (its `member-card.int.test.ts` stays green). **Exit:** `npm run check`, `npm run test:integration`.
3. Move the register's page schema to `src/features/paging/page-param.ts` with its own test; add `listMembers`, `parseMembersPageParams`, the routes and the formatters with unit tests and `list-members.int.test.ts`; register `listMembers`. **Exit:** `npm run check`, `npm run test:integration`.

### Phase 3: Screen

4. Add `MembersList` with `members-list.test.tsx`, the page, `members/surface.test.ts`, and „Członkowie” on the Operator panel home. **Exit:** `npm run check`, `npm run build`.

### Phase 4: Archive and QA

5. Archive the Delta into `.ai/specs/capabilities/members-list.md`; run `npm run check`, `npm run build`, `npm run test:integration`, then M1–M4 with screenshots and the tested SHA on the PR. **Exit:** all green.

## Risks

- **Data scoping (risk-high).** The first screen with many Members' dues. Every read filters by `ctx.organizationId`; the loader reads Allocations only for the profile ids the caller already selected, and also by Organization; a two-Organization test with clashing numbers and years; the registry entry.
- **A wrong year misinforms the board.** The rule stays in the core (`duesLedger`, `summarizeDues`); the list does no arithmetic.
- **Refactor of `getOwnCard`.** Guarded by `member-card.int.test.ts`, unchanged.
- **Collation (E8).** Database order for Polish letters is pinned by a test, not asserted correct.

## Progress

PR: #64

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Core

- [x] 1.1 Add summarizeDues to the core — 7a993f6a

### Phase 2: Data

- [x] 2.1 Add the shared loadMemberDues and move getOwnCard onto it — d0ccff7c
- [x] 2.2 Add listMembers, its page params, routes and formatters — 9a992e8a

### Phase 3: Screen

- [x] 3.1 Add the members list page and the Operator panel link — 74243c1e

### Phase 4: Archive and QA

- [x] 4.1 Archive the Delta and run the full checks and manual QA — dd144676

Branch coverage of `dues-summary.ts`: 100% lines, branches and functions, measured with Node's built-in test coverage through a scratch adapter mapping the `vitest` API onto `node:test` (no new dependency), as the #17 run did.

Manual QA M1–M4 passed on b5a362e3 (built standalone server, throwaway PostgreSQL with the demo seed via the E2E harness plus fixture Members inserted by SQL, Playwright Chromium; screenshots on the PR). M4: with 500 Members, page 1 and page 10 answered in 19–56 ms. QA found that at 360 px the register's minimum table width hid „Lata składkowe” behind the scroll box; fixed in b5a362e3 by dropping the minimum width.
