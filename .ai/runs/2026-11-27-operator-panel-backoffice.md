# Execution plan: Operators find their panel as „Zaplecze” at /backoffice (#66)

Source doc: .ai/specs/2026-11-27-operator-panel-backoffice.md
Issue: #66 (story), closed by this PR
Spec PR: #72 (merged, design-only)
Engine: om-auto-create-pr (steps: 7, --loop: no)

## Goal

Rename the Operator panel from „Panel zarządu” at `/operator` to „Zaplecze” at `/backoffice` (D38), with no redirect from `/operator` (D45, spec Q2): old URLs become the not-found page.

## Scope

- App: `git mv apps/web/src/app/(operator)/operator → (operator)/backoffice`; `PageProps<"/backoffice/…">`; `MEMBERS_PATH`, `TRANSFERS_PATH`, `NEW_TRANSFER_PATH`, `TRANSFER_IMPORT_PATH`; the nav item (`panel-nav.ts`); the home heading and title „Zaplecze”; the `/` placeholder card „Zaplecze”.
- Tests: every unit, integration and E2E expectation of `/operator…` and „Panel zarządu”; the `enforcement.test.ts` fixture paths; `members/surface.test.ts`'s `ROUTE_DIR`; new `src/app/backoffice-routes.test.ts`; E2E 404 assertions for `/operator` and `/operator/transfers?page=2`.
- Docs: BACKWARD_COMPATIBILITY.md §3, `docs/architecture.md`, `apps/web/AGENTS.md`, the route table in `.ai/specs/engineering-standards.md`.
- Delta archive: `.ai/specs/capabilities/access.md`, `member-panel.md`, `members-list.md`, plus the prefix rewrite in `members-list.md` and `transfers.md`.

## Non-goals

- Renaming the role value `operator`, the route group `(operator)`, `requireOperator`, `operatorAction` or `operator-registry.ts` (spec, Alternatives).
- Any redirect or proxy for `/operator` (Q2).
- The discovery prototypes' „Panel zarządu” (D36).
- `/me/payments` missing from BACKWARD_COMPATIBILITY.md (reported in the spec's Prior spec drift, not fixed here).
- Removing the `/` placeholder page (#68).

## Implementation Plan

### Phase 1: „Zaplecze” at /backoffice

1. Characterize: run `panel-nav.test.ts`, `features/members/surface.test.ts`, `enforcement.test.ts` on the unchanged code (E2E `member-signs-in.spec.ts` is exercised green on main's CI). Nothing committed.
2. Move the folder and the route constants; update unit and integration expectations, `enforcement.test.ts` fixtures and `surface.test.ts`'s `ROUTE_DIR`. **Exit:** `npm run check`, `npm run test:integration`.
3. Relabel: nav label, home heading and title „Zaplecze”; the `/` placeholder card; `panel-nav.test.ts`. **Exit:** `npm run check`; `git grep "Panel zarządu" -- apps` finds nothing.
4. Add `src/app/backoffice-routes.test.ts`. **Exit:** it passes, and fails with a scratch `(operator)/operator/` folder.
5. E2E: `member-signs-in.spec.ts` (anonymous loop, Member redirect, Operator opens „Zaplecze”, sees the heading and „Członkowie”), the other E2E specs' URLs, and the 404 assertions. **Exit:** `npm run build`, `npm run test:e2e`.
6. Docs: BACKWARD_COMPATIBILITY.md §3, `docs/architecture.md`, `apps/web/AGENTS.md`, `.ai/specs/engineering-standards.md`. **Exit:** `npm run format:check`; the spec's `git grep` lists only the E2E 404 assertions and the route-tree test.
7. Archive the Delta into the capability specs. **Exit:** `npm run format:check`.

## Risks

- **Protected surface without a redirect.** Page URLs are protected (BACKWARD_COMPATIBILITY.md §3); the owner waived the redirect (Q2). The PR title carries `!` and a Breaking change section.
- **Missed literal in a wide, mechanical diff.** Covered by `npm run check`, integration and E2E suites and the new route-tree test.
- **Issue #66 text out of step.** Its AC 3–4 still describe a redirect; D45 and the approved spec supersede them.

## Progress

PR: #73

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: „Zaplecze” at /backoffice

- [x] 1.1 Characterize the frozen tests on unchanged code — no commit (53 tests green on b516f87a)
- [x] 1.2 Move the folder and the route constants — e192e044
- [x] 1.3 Relabel to „Zaplecze” — 1ad926d7
- [x] 1.4 Route-tree check — 22c0f1f3
- [x] 1.5 E2E — 0c578417
- [x] 1.6 Docs — d817b789
- [x] 1.7 Archive the Delta — 06466d46
- [x] Post-review fix: record the waived /operator redirect in BACKWARD_COMPATIBILITY.md — 9a826fda
