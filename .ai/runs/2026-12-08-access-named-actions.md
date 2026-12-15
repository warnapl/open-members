# Access: Operator actions are authorized by named actions, Phase 1 (#133)

Source doc: .ai/specs/2026-12-08-access-named-actions.md

## Goal

Every Backoffice page and Operator Server Action checks a named action (D56) instead of the `operator` role. The `operator` role holds all nine named actions and `member` none, so nobody sees a change: every Operator keeps working, and everyone refused today is still refused. `operatorAction` gains its named-action argument, which unblocks #125 (`organization.edit`) and #126 (`rates.edit`).

## Scope

Phase 1 of the spec ("pages and actions check named actions"). The spec's Phasing says "Two phases, one PR each", so Phase 2 (checked query signatures, the query static rules and the query side of the registry) ships on its own PR. Task #133 is done when both have merged, so this PR says `Refs #133`.

- New `apps/web/src/server/permissions.ts` (catalogue, `Permission`, `can`, `PermittedContext`, `AnyPermittedContext`, `permit`) and `role-permissions.ts` (role → named actions), with `permissions.test.ts`.
- `apps/web/src/server/action-wrappers.ts`: `operatorAction(name, permissions, schema, handler)`; the seven actions and the test fixtures migrate.
- `apps/web/src/server/guards.ts`: `requirePermission(...)` replaces `requireOperator()`; the ten `(operator)` pages switch per spec section 2.
- `apps/web/src/server/enforcement.ts`: `backofficeRoutePermissions` with the page and layout rule; the `operatorAction` named-action rule; the scan returns each action's named actions.
- Tests: `guards.int.test.ts`, `action-wrappers.int.test.ts`, `authorization-matrix.int.test.ts` (registry `permissions`, source-equality test, replaced-map denied-path row), `members/surface.test.ts`, the integration tests that called `requireOperator()`.
- Docs: engineering standards, `apps/web/AGENTS.md`, `CODE_REVIEW.md`, `docs/architecture.md`; archive into `.ai/specs/capabilities/access.md`.

## Non-goals

- Query signatures stay `OrgContext` (Phase 2). A `PermittedContext` is assignable to `OrgContext`, so queries compile unchanged.
- The query static rule, the type-assertion rule over `src`/`tests`/`e2e` and query registration completeness (Phase 2).
- No schema, data, UI, navigation or button change (Q3, Q4). `memberAction` and `requireMember` unchanged. `packages/core` untouched.

## Decisions recorded for this run

- `permit` needs the `Exact` parameter type of section 4 already in Phase 1, because `requirePermission` and `operatorAction` take their named actions through it and the Phase 1 type tests cover widened arguments.
- The type-only brand in `PermittedContext` is created by one cast inside `permit`. The cast ban (static rule) is Phase 2 per the spec's Implementation Plan.

## Implementation plan

### Phase 1: pages and actions check named actions

1. Characterize: confirm the matrix, guards, wrappers and enforcement tests pin today's refusals for every caller row; add any missing per-page refusal case and commit it alone.
2. Catalogue and role map with unit tests.
3. `operatorAction` named-action argument; migrate the seven actions and fixtures; replaced-map test in `action-wrappers.int.test.ts`.
4. `requirePermission`; switch the ten pages; remove `requireOperator`; update test callers and `members/surface.test.ts`; replaced-map tests in `guards.int.test.ts`.
5. Static checks for pages and actions with must-fail fixtures; type tests for widened arguments.
6. Matrix: `permissions` on action entries, source-equality test, replaced-map denied-path row.
7. Docs: engineering standards, `apps/web/AGENTS.md`, `CODE_REVIEW.md`, `docs/architecture.md`.
8. Archive the Phase 1 part of the Delta into `.ai/specs/capabilities/access.md`.

## Risks

- Every in-flight branch with an Operator page or action must adopt the new form (spec, Risks); the compiler and the static check name each site.
- The all-or-none invariant keeps the `/me` redirect loop-free (E4); a unit test pins it.

## Progress

PR: #143

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: pages and actions check named actions

- [x] 1.1 Characterize today's refusals — a7f70089
- [x] 1.2 Catalogue and role map — 533b3096
- [x] 1.3 Actions take named actions — 8c5d42fb
- [x] 1.4 Pages call requirePermission — 20a903f7
- [x] 1.5 Static checks for pages and actions — 2eb00b58
- [x] 1.6 Matrix for actions — 2ca50ec7
- [x] 1.7 Docs — f1db546d
- [x] 1.8 Archive the Phase 1 Delta — 2217ce9b
