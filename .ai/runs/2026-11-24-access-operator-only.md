# Execution plan: only Operators can use the Operator panel, enforced on the server

Source doc: .ai/specs/2026-11-23-access-operator-only.md
Issue: #13 (story), closed by this PR
Upstream: #11 merged as c05fe441 (PR #34)
Status: complete

## Goal

Implement the approved operator-only spec. Every Server Action is built with `memberAction` or `operatorAction`, which resolve the caller on the server and return typed refusals. Static checks fail CI when an action, page, route or data-loading layout skips its guard. An authorization matrix harness proves that a Member cannot run Operator operations and that an Operator of Organization A never reads or changes Organization B's data.

## Scope

The spec's Implementation Plan, steps 0–7:

- the readiness gate;
- amendments to `engineering-standards.md` and `CODE_REVIEW.md`;
- `resolveOrgContext()` in `guards.ts`;
- `action-wrappers.ts`;
- `enforcement.ts` with its unit tests;
- the two-Organization `world` builder, the fixtures and the Operator registry;
- the matrix and negative integration tests;
- the Delta archive into `.ai/specs/capabilities/access.md`.

## Non-goals

These come from the spec's Out of scope:

- real Operator operations (#15, #17, #22);
- Member-level ownership (#14, #18);
- a Prisma scoping extension or row-level security;
- multi-Organization switching;
- Playwright tests;
- rate limiting of actions;
- Polish messages for the error codes;
- the request-boundary replay of AC2 (#15).

## Readiness gate (step 0)

#11 merged as c05fe441 (PR #34). Each upstream interface was checked against `main`:

- `OrgContext`, `requireSession()`, `requireMember()` and `requireOperator()` exist, with the redirects to `/sign-in`, `/no-membership` and `/me` (`apps/web/src/server/guards.ts`).
- `Organization` and `MemberProfile` exist (`apps/web/prisma/schema.prisma`), and so does the `/operator` page.
- The Testcontainers setup, the builders and the `testRequest` cookie jar exist (`apps/web/tests/integration/`).
- `server-only` is already aliased in the integration project, so Step 2 adds no alias.
- The throttle logs with `console.warn("auth.throttled", reason)`.
- `/api/auth` is removed and `auth-routes.test.ts` guards that.
- `signInAction` and `signOutAction` are the only actions.
- The test commands are `npm test` for unit tests and `npm run test:integration`; CI's integration job runs `tests/integration/**/*.int.test.ts`.

**One difference.** The spec's Q5 table says `app/(auth)/no-membership/page.tsx` calls `requireSession`. #11 built a stricter session-only guard instead, `requireNoMembership()`, which calls `requireSession()` and also sends a Member to `/me`. #11 also calls it inside the `NoMembershipNotice` component, not in the page file.

This run moves that call into the page file and classifies the page by `requireNoMembership`. The behaviour is unchanged and the guard is stronger than the spec asks for, so this run does not stop to revise the spec. The PR records the difference for the owner.

**Owner decision (2026-11-24):** `requireNoMembership()` on `/no-membership` is accepted. The spec's Q5 table now says so.

## Implementation Plan

### Phase 1: Wrappers

1. Amend `engineering-standards.md` and `CODE_REVIEW.md` for:
   - the wrapper signature `(name, schema, handler)` and its two call shapes;
   - `auth.unauthenticated`, `action.invalid_call`, `<area>.not_found` and `formErrors`;
   - static enforcement;
   - the refusal log fields;
   - the registry;
   - the session-only `/no-membership` guard.
2. Add `resolveOrgContext()` to `guards.ts`, sharing the session lookup, and rebuild `requireMember()` on it. Test the outcomes `no_session`, `no_profile` with `userId`, success, and a throw for a missing Organization.
3. Add `action-wrappers.ts` and `action-wrappers.int.test.ts`. The test covers the order of checks, every arity, the validation result, E1, E2 and the Q6 log objects.

### Phase 2: Static enforcement

4. Add `enforcement.ts`:
   - the helpers `findUnguardedExports`, `classifyRouteFile` and `findUnregisteredOperatorActions`;
   - the `"use server"` scan;
   - the empty `memberActionAllowList`;
   - fixture unit tests that must fail.

   Add `enforcement.test.ts` over the real tree, and move the `/no-membership` guard call into its page.

### Phase 3: Authorization matrix

5. Add the two-Organization `world` builder, the fixtures, the Operator registry and a smoke test for `world`.
6. Add `probes.ts`, `authorization-matrix.int.test.ts` and `authorization-negative.int.test.ts`.

### Phase 4: Archive and QA

7. Archive the Delta into `.ai/specs/capabilities/access.md`. Then run the full gate and manual QA M1–M2 with screenshots.

## Delta archive (engine brief addition)

The Delta has only ADDED requirements, so no characterization steps are needed. Step 7 appends the four requirements of `### Capability: access` to `.ai/specs/capabilities/access.md`, after #11's entries. Their headings move up two levels, and every section ends with `Source: .ai/specs/2026-11-23-access-operator-only.md`. The spec file is not edited. The commit is `docs(spec): archive delta of access-operator-only`.

## Risks

- **Auth and data scoping (`risk-high`).** The wrapper contract and its result codes become the API for every later action.
- **Static checks are syntactic.** A guard called only in dead code passes them. Code review stays the backstop.
- **Docker is needed for the integration tests.** If Docker is unavailable, the PR states which integration tests did not run.

## Progress

PR: #36

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Wrappers

- [x] 1.1 Amend engineering standards and CODE_REVIEW.md — 7e945517
- [x] 1.2 Add resolveOrgContext to guards — e163cc7f
- [x] 1.3 Add memberAction and operatorAction wrappers — cf77d1ed

### Phase 2: Static enforcement

- [x] 2.1 Add static enforcement checks and their tests — 5c52e0ac

### Phase 3: Authorization matrix

- [x] 3.1 Add the two-Organization world, fixtures and registry — e346b4a9
- [x] 3.2 Add probes, the authorization matrix and negative tests — f2d81117

### Phase 4: Archive and QA

- [x] 4.1 Archive the Delta and run the full gate with manual QA — c49702fe
