# Execution plan: sign in Members and Operators to their panels

Source doc: .ai/specs/2026-11-23-access-sign-in.md
Issues: #11 (story) and #12 (data-model task), closed by this PR
Stacked on: #33 (Phase 0, integration-test infrastructure). This PR targets that branch until #33 merges, then retargets `main`.

## Goal

Implement Phases 1–4 of the approved sign-in spec: a Member or Operator of the configured Organization signs in on `/sign-in` and lands on `/me`. Operators also reach `/operator`. Visitors without a session go to `/sign-in`. The Better Auth HTTP surface is closed.

## Scope

As listed in the spec's Implementation Plan, steps 2–11: decision-doc amendments, the `Organization`/`MemberProfile` data model and migration, organization context and guards, the sign-in throttle, the two hand-written auth actions and the sign-in form, removal of the catch-all auth route, the panel shells and navigation, the demo seed, and the Delta archive into `.ai/specs/capabilities/access.md`.

## Non-goals

Taken from the spec's Out of scope: account editing, sign-up, password reset, `memberAction`/`operatorAction` wrappers and their enforcement test (#13), card and greeting content (#21), Playwright (Q8), and the "paid until" rename.

## Implementation Plan

### Phase 1: Decisions and data

1. Amend ADR-0001, the engineering standards and the brief's Terms note (Q1, Q2, Q10, Q11).
2. Add `OrgRole`, `Organization` and `MemberProfile` with the `add_organization_membership` migration and hand-written CHECK constraints; `migrations.int.test.ts`.

### Phase 2: Organization context and guards

3. Add `OPEN_MEMBERS_ORG_SLUG` and `OPEN_MEMBERS_TRUST_PROXY` to `env.ts` and `.env.example`, plus `org-context.ts` with `findMemberProfile`; the env unit test and the missing-Organization integration test (E6).
4. Add `guards.ts` (`requireSession`, `redirectIfSignedIn`, `requireMember`, `requireOperator`) and `guards.int.test.ts`.

### Phase 3: Sign-in, sign-out, closed HTTP surface and shells

5. Add `sign-in-throttle.ts` and its unit tests.
6. Add the `features/auth` schemas, the two hand-written actions, the sign-in form and `/sign-in`; `sign-in.int.test.ts` and `sign-in-page.test.tsx`.
7. Delete `app/api/auth/[...all]/route.ts`; `auth-routes.test.ts`.
8. Add `panel-nav.ts`, the `(member)` layout, `/me`, `/operator` and `/no-membership`; `panel-nav.test.ts` and `no-membership.int.test.ts`.

### Phase 4: Seed and archive

9. Add `prisma/seed.ts`, the `db:seed` script and the README's local demo setup; `seed.int.test.ts`.
10. Archive the Delta into `.ai/specs/capabilities/access.md` (`docs(spec): archive delta of access-sign-in`); run the full gate and the manual QA script M1–M10 with screenshots.

## Delta archive (engine brief addition)

The spec's Delta has only ADDED requirements, so no characterization steps are needed. Step 10 applies the `### Capability: access` block to `.ai/specs/capabilities/access.md` per the merge rules in `om-auto-implement-spec`'s `references/delta-archive.md`. The file is created with the capability header; headings shift up two levels; every section ends with `Source: .ai/specs/2026-11-23-access-sign-in.md`; the spec file itself is not edited.

## Risks

- Auth, sessions and a schema migration: `risk-high`. Integration tests cover every guard row, sign-in, sign-out, the migration up/down/up and the seed.
- Cache Components: session reads must stream behind `<Suspense>`; the build validates this.
- The throttle is in memory (accepted in the spec's Risks).

## Progress

PR: #34

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Decisions and data

- [x] 1.1 Amend ADR-0001, the engineering standards and the brief's Terms note — 7bc3ce0f
- [x] 1.2 Add Organization and MemberProfile with the add_organization_membership migration — f8b96284

### Phase 2: Organization context and guards

- [x] 2.1 Add the organization env settings and org-context — dc43f577
- [x] 2.2 Add the guards and their integration tests — 922db282

### Phase 3: Sign-in, sign-out, closed HTTP surface and shells

- [x] 3.1 Add the sign-in throttle — e99e0cf1
- [x] 3.2 Add the auth actions, the sign-in form and /sign-in — 77bc13bc
- [x] 3.3 Remove the Better Auth HTTP route — 3becf044
- [x] 3.4 Add panel navigation and the /me, /operator and /no-membership shells — 4f399fa6

### Phase 4: Seed and archive

- [x] 4.1 Add the demo seed and the local demo setup — ed07e815
- [x] 4.2 Archive the Delta and run manual QA — a9816e40
