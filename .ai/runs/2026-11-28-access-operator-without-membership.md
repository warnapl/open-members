# Execution plan: an Operator who is not a Member uses only „Zaplecze” (#69, #70)

Source doc: .ai/specs/2026-11-28-access-operator-without-membership.md
Issue: #69 (story) and #70 (task `role-schema`), both closed by this PR
Spec PRs: #79 and #80 (merged, design-only)
Engine: om-auto-create-pr (steps: 10, --loop: no)

## Goal

An account can hold the Operator role in an Organization without a member profile. It works in „Zaplecze” only, with no Member panel, card, number or dues, while an Operator who is also a Member sees no change (D37, D41). Stored roles move to `organization_roles`, `member` is derived from the profile, and `member_profiles.role` is dropped (D46). The demo's Ola becomes an Operator only (D44).

## Scope

- Schema: `OrganizationRole` (`organization_roles`, enum `organization_role`) with a backfill migration; a second migration drops `member_profiles.role` and `org_role`.
- `src/server/org-context.ts`, `guards.ts`, `panel-home.ts`, `action-wrappers.ts`: `roles`, `memberId: string | null`, `MemberContext`, `hasRole`, `findStoredRoles`, `requireOrgContext()`, `requireMember()` → `/backoffice` without `member`, `requireOperator()` on `requireOrgContext()`, `no_role`, `panelHome(roles)`, `memberAction` refusal.
- `src/features/auth/panel-nav.ts`, `components/panel-shell.tsx`: `panelNavItems(roles)`, `PanelNav` on `requireOrgContext()`.
- Member queries (`member-card`, `member-details`, `member-payments`) take `MemberContext`.
- `prisma/demo-seed.ts`, `prisma/seed.ts`: Ola as an `operator` row without a profile; the demo Settlement removed; `legacy` and `role` conflicts.
- Tests: builders, authorization world, guard, wrapper, landing, sign-in, members-list, settle-form, seed and migration tests; E2E journeys.
- Docs: `AGENTS.md`, `apps/web/AGENTS.md`, engineering standards, any README/`docs/` line about Ola's card; the Delta archived into `.ai/specs/capabilities/`.

## Non-goals

- A screen that manages accounts or roles (N02).
- A role-to-permission map (only when a role needs less than an Operator).
- `/no-membership` sending a role-only Operator straight to `/backoffice` (Q6).
- Any change to `packages/core` or to the Operator queries' filters.

## Implementation Plan

### Phase 1: an Operator without a member profile

1. Characterize: run the integration, unit and E2E tests that pin each MODIFIED requirement on the unchanged code. Nothing committed.
2. Migration 1: `organization_roles` and its backfill, migration tests, `TRUNCATE` lists, `buildOperator`, `buildMember({ role: "operator" })` also writes the row. **Exit:** `npm run check`, `npm run test:integration`.
3. Context and guards: `roles`, `hasRole`, `MemberContext`, `findStoredRoles`, `requireOrgContext()`, `requireMember()`, `requireOperator()`, `panelHome(roles)`, `no_role`; retype the Member queries; context, guard, landing and sign-in tests for the five kinds of account. **Exit:** `npm run check`, `npm run test:integration`.
4. Migration 2: drop `member_profiles.role` and `org_role`; remove every read or write of the profile's role; rollback test. **Exit:** `npm run check`, `npm run test:integration`, the spec's `git grep` finds nothing.
5. Wrappers: `hasRole` in both; `memberAction` refuses without `member`; test-only Member action; authorization world `a.operatorWithoutProfile`, `operatorOfBRoleOnly`; matrix and negative suite. **Exit:** `npm run test:integration`.
6. Navigation and Operator lists: `panelNavItems(roles)` with unit tests, `PanelNav` on `requireOrgContext()`, `/backoffice` renders for a role-only Operator; members list and settle picker exclude them. **Exit:** `npm run check`, `npm run test:integration`.
7. Demo seed: Ola as a role-only Operator; `DEMO_SETTLEMENT` removed; `legacy` and `role` conflicts with the runner message; seed tests. **Exit:** `npm run test:integration`.
8. E2E: `member-signs-in`, `member-sees-card`, `member-sees-history`, `settle-transfer`. **Exit:** `npm run build`, `npm run test:e2e`.
9. Docs: `AGENTS.md`, `apps/web/AGENTS.md`, engineering standards, README/`docs/` lines. **Exit:** `npm run format:check`.
10. Archive the Delta into `.ai/specs/capabilities/access.md`, `member-panel.md` and `members-list.md`. **Exit:** `npm run format:check`.

## Risks

- **Authorization change (risk-high).** `requireOperator()` no longer implies a profile, and `memberAction` gains a refusal. The `MemberContext` type split makes the compiler reject Member code that receives an Operator's context without a profile.
- **Destructive migration.** Migration 2 drops a column and a type in its own migration, with the rollback SQL tested; the release gap of BACKWARD_COMPATIBILITY.md §1 is waived by D46.
- **Shared dev database.** Other worktrees share the PostgreSQL container. Applying the migrations there is approved (spec, Local databases); integration tests use Testcontainers.
- **Demo databases** seeded before this story stop with `SeedConflictError("legacy")` and must be recreated (Q4).
- **Migrations generated on a scratch database.** `prisma migrate dev --create-only` ran against a new `openmembers_op69` database in the shared container, not the shared `openmembers` one, so no other worktree's dev database gained migrations its branch does not have.
- **Deviation: the history journey.** The spec settles Ewa's 2026 in `member-sees-history.spec.ts`. On the shared E2E database that would break three Ewa assertions in other journeys: her empty card, and her 2026 / 120 zł and then 2027 offers in `settle-transfer.spec.ts`. The journey settles Kuba's whole 2026 (his card then shows 31.12.2026) and 60 zł of Ewa's 2035 instead, so the Transfer is still shared.
- **Deviation: the „Zaplecze” home page.** It linked to „Mój panel”, which for an Operator without a profile only bounces back. It now shows that link only to an Operator who is also a Member (spec, UI/UX: nothing that leads to a Member panel). The E2E journey caught it.
- **Addition at the owner's request (2026-11-28):** the demo accounts' emails moved from `@klub-gumowej-kaczki.example` to `@kaczuszki.club`. `.example` is reserved and never receives mail. `kaczuszki.club` is a public domain, but the app sends no email.

## Progress

PR: #81

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: an Operator without a member profile

- [x] 1.1 Characterize — no commit (87 integration and 2 unit tests green on f7e03e6f; E2E `member-sees-card` green on `main` CI)
- [x] 1.2 Migration 1: roles table and backfill — fa4138f6
- [x] 1.3 Context and guards — 37fd9b06
- [x] 1.4 Migration 2: drop the old column — 5dd018fb
- [x] 1.5 Wrappers — dc1523df
- [x] 1.6 Navigation and Operator lists — 03d90ece
- [x] 1.7 Demo seed — c9a40338 (demo emails on `kaczuszki.club` at the owner's request: cfe0e0df)
- [x] 1.8 E2E — d7e4bbf9 (18 E2E green twice; includes the „Zaplecze” home link fix)
- [x] 1.9 Docs — 8e57ff2b
- [x] 1.10 Archive the Delta — 25252a28
- [x] Review: approve, no blocker or major; minors fixed (CODE_REVIEW.md refusal rules, old-domain demo accounts answer `legacy`, comment wrap) — 374efde1
