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

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: an Operator without a member profile

- [ ] 1.1 Characterize
- [ ] 1.2 Migration 1: roles table and backfill
- [ ] 1.3 Context and guards
- [ ] 1.4 Migration 2: drop the old column
- [ ] 1.5 Wrappers
- [ ] 1.6 Navigation and Operator lists
- [ ] 1.7 Demo seed
- [ ] 1.8 E2E
- [ ] 1.9 Docs
- [ ] 1.10 Archive the Delta
